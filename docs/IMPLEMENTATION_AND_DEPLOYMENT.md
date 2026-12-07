# TravelBuddy — Implementation & Deployment Guide

> Version 1.1 · React 19 + TypeScript + Tailwind v4 · FastAPI + PostgreSQL
> Free hosting: **Cloudflare Pages + Render + Neon + Cloudinary + Brevo**. **No Docker required.**
> Photos have their own how-to: [`PHOTOS.md`](PHOTOS.md).

## Contents
1. [What you're getting](#1-what-youre-getting)
2. [Architecture](#2-architecture)
3. [Which database, and why](#3-which-database-and-why)
4. [Repository structure](#4-repository-structure)
5. [Data model & booking lifecycle](#5-data-model--booking-lifecycle)
6. [Photo system](#6-photo-system)
7. [API reference](#7-api-reference)
8. [Run locally (no Docker)](#8-run-locally-no-docker)
9. [Configuration reference](#9-configuration-reference)
10. [Deploy for free, step by step](#10-deploy-for-free-step-by-step)
11. [CI/CD pipeline](#11-cicd-pipeline)
12. [Daily operations](#12-daily-operations)
13. [Quality & verification](#13-quality--verification)
14. [Security](#14-security)
15. [Next steps: Razorpay, WhatsApp API, Instagram ads](#15-next-steps-razorpay-whatsapp-api-instagram-ads)
16. [Troubleshooting](#16-troubleshooting)
17. [Costs & limits](#17-costs--limits)

---

## 1. What you're getting

**Customers (no login):** home with live stats, mood picker, hand-drawn trail map of the Sahyadri around Pune and past-batch polaroids · explore with search, category filters and map view · trek pages with an elevation-profile itinerary (a hiker walks it as you scroll), batch picker with live seats left, **Book Now / Pack it** · backpack cart · checkout with one ticket stub per traveller · **UPI QR with exact amount and booking code**, 30-minute seat-hold countdown, 12-digit UTR + optional screenshot · ticket page with status timeline and **passport stamp + confetti** when confirmed · find-my-booking (code + phone) · **Photo Wall** and batch reunion walls · light and dark mode.

**Admin (`/admin`):** dashboard · **payments to verify** (UTR, screenshot → Confirm / Reject / WhatsApp) · bookings with search by code, name, phone, email or UTR · treks (create, edit, archive, restore, itinerary editor, map coordinates, cover upload or pick-from-library) · batches (seats, pickup points, participants CSV) · **Photos** library · stories moderation.

**Built-in rules:** seats are never oversold (batch row locked during booking, proven by a concurrency test) · unpaid orders expire after 30 minutes with no paid cron · late payments are accepted and flagged, never lost · a UTR can't be reused · prices are always recalculated on the server.

---

## 2. Architecture

```mermaid
flowchart LR
  U["Customer / Admin"] -->|HTTPS| CF["Cloudflare Pages<br/>React static site"]
  CF -->|"/api/* and /media/* (Pages Function proxy)"| R["Render<br/>FastAPI, Python runtime"]
  R --> N[("Neon<br/>PostgreSQL")]
  R -->|HTTP API| B["Brevo email"]
  R -->|upload / delete| C["Cloudinary photos"]
  U -->|"UPI QR / deep link"| UPI["Any UPI app"]
  GH["GitHub Actions"] -->|deploy hook| R
  GH -.->|git integration| CF
```

The site calls `/api/...` on its **own domain**; a tiny Cloudflare Pages Function (`frontend/functions/api/[[path]].ts`) forwards it to Render. That keeps the admin cookie first-party and avoids CORS. Locally the Vite dev server does the same thing.

---

## 3. Which database, and why

| Where | Database | Setup |
|---|---|---|
| Your laptop | **SQLite** — one file, `backend/travelbuddy.db` | None (default in `.env`) |
| Production | **PostgreSQL on Neon** (free) | Paste one connection string |

The same code runs on both. Supabase also works with no code change — it's PostgreSQL — but free Supabase projects pause after 7 days without activity and need a manual restore; Neon wakes up by itself. A **JSON file is not suitable**: the free Render disk is wiped on every restart/deploy, and a file can't lock seats when two people book the last seat at once.

---

## 4. Repository structure

```
backend/
  app/main.py              app, error format, health check, /media mount
  app/core/                config, db, security (argon2 + JWT), rate limit, time
  app/models, app/schemas  SQLAlchemy models, Pydantic contracts
  app/services/            orders, inventory, serializers, email, storage, turnstile, links
  app/api/                 public.py · orders.py · admin.py · deps.py
  alembic/                 migration 0001
  scripts/                 seed.py (10 treks + 60 sample photos) · create_admin.py
  tests/                   41 tests (API, photos, units, concurrency)
  start.sh                 migrate → bootstrap admin → serve
frontend/
  src/styles/globals.css   design tokens, light + dark
  src/lib · store · hooks  api client, types, cart, theme, upload
  src/components/          ui · journal (Polaroid, Stamp, Lightbox…) · trek · booking · layout
  src/pages/               public pages + admin/*
  functions/               Cloudflare Pages proxy, robots.txt and dynamic sitemap
  public/seed-photos/      12 illustrated Sahyadri scenes
  public/_redirects        SPA fallback for Cloudflare Pages
```

---

## 5. Data model & booking lifecycle

| Table | Purpose |
|---|---|
| `treks` | Permanent product: slug, category, difficulty, price, itinerary, lat/lng, cover, archived |
| `batches` | One dated run: dates, price, seats, pickup points, status |
| `media` | Photos/videos linked to a batch and/or trek |
| `customers` | Guest details, matched by phone |
| `orders` · `order_items` · `participants` | Booking code, private token, amount, status, hold expiry, travellers |
| `payments` | `UPI_MANUAL` or `RAZORPAY`, UTR, proof URL (Razorpay columns ready) |
| `experiences` | Reviews, shown after approval |

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT: checkout (seats held 30 min)
  PENDING_PAYMENT --> PAYMENT_SUBMITTED: UTR submitted
  PENDING_PAYMENT --> EXPIRED: hold ends
  EXPIRED --> PAYMENT_SUBMITTED: paid late (flagged)
  PAYMENT_SUBMITTED --> CONFIRMED: admin confirms (email)
  PAYMENT_SUBMITTED --> REJECTED: admin rejects (email)
  CONFIRMED --> CANCELLED: admin cancels
```

---

## 6. Photo system

`app/services/storage.py` picks the backend automatically: **local disk** (`backend/media/`, served at `/media/...`) when Cloudinary isn't configured, **Cloudinary** when all three keys are set. Everything — trek covers, batch galleries, the photo wall, payment screenshots — goes through it. Filenames are sanitised, image dimensions are read from the file header, uploads are type- and size-checked, and deleting a photo also removes the file and clears any cover that used it. See [`PHOTOS.md`](PHOTOS.md).

---

## 7. API reference

Interactive docs at `http://localhost:8000/api/docs` (hidden in production). All routes are under `/api`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` · `/config` · `/stats` | — | Health (incl. DB + storage mode), public settings, counters |
| GET | `/treks` · `/treks/{slug}` | — | Trek list / detail |
| GET | `/batches?when=upcoming\|past` · `/batches/{id}` | — | Batches, reunion wall |
| GET | `/gallery?trek_slug=` | — | Public photo wall |
| GET/POST | `/experiences` | — | Reviews (submit: 5/hour/IP) |
| POST | `/orders` | — | Create booking (10/min/IP) |
| GET | `/orders/{token}` · POST `/orders/{token}/payment` | token | Ticket, submit UTR + screenshot |
| POST | `/orders/lookup` | — | Code + phone → token |
| POST/GET | `/admin/login` · `/admin/logout` · `/admin/me` | cookie | Session |
| GET | `/admin/dashboard` | admin | Counters |
| CRUD | `/admin/treks` · `/admin/batches` (+ participants.csv) | admin | Catalogue |
| GET/POST | `/admin/orders` · `/admin/orders/{id}/confirm\|reject\|cancel` | admin | Bookings |
| GET | `/admin/storage` · `/admin/media` | admin | Storage mode, photo library |
| POST | `/admin/media/upload` · `/admin/media` (by URL) | admin | Add photos |
| PATCH/DELETE | `/admin/media/{id}` · POST `/admin/media/{id}/set-cover` | admin | Manage photos |
| GET/PATCH/DELETE | `/admin/experiences` | admin | Moderation |

---

## 8. Run locally (no Docker)

```powershell
.\scripts\dev.ps1 setup    # Python venv, npm install, SQLite DB, 10 treks + 60 sample photos
.\scripts\dev.ps1 admin    # create the admin (asks for a password)
.\scripts\dev.ps1 api      # terminal 1 -> http://localhost:8000/api/docs
.\scripts\dev.ps1 web      # terminal 2 -> http://localhost:5173
```
macOS/Linux: `make setup && make admin`, then `make api` and `make web`.
After your first `npm install`, commit `frontend/package-lock.json` so CI uses `npm ci`.

---

## 9. Configuration reference

**Backend** (`backend/.env` locally, Render → Environment in production)

| Variable | Notes |
|---|---|
| `ENV` | `production` hides `/api/docs` and refuses the default secret |
| `DATABASE_URL` | Default SQLite. Production: paste Neon's/Supabase's string as-is (converted for asyncpg automatically) |
| `SECRET_KEY` | 48+ random chars (Render generates it) |
| `FRONTEND_URL` / `CORS_ORIGINS` | Your site URL, e.g. `https://travelbuddy.pages.dev` |
| `COOKIE_SECURE` / `COOKIE_SAMESITE` | `true` / `lax` in production |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Created on first boot if missing; never overwritten |
| `UPI_ID` / `UPI_PAYEE_NAME` / `BUSINESS_PHONE` | Shown in the QR / WhatsApp links |
| `SEAT_HOLD_MINUTES` / `MAX_PAX_PER_BOOKING` | Default 30 / 20 |
| `GOOGLE_RATING` / `GOOGLE_REVIEWS` | Displayed on the site |
| `BREVO_API_KEY` / `EMAIL_FROM` / `ADMIN_NOTIFY_EMAIL` | Empty key = emails only logged |
| `CLOUDINARY_*` | **Required in production**; empty = local disk |
| `MAX_UPLOAD_MB` / `MAX_PROOF_UPLOAD_MB` | 10 / 4 |
| `TURNSTILE_SECRET_KEY` | Optional captcha |

**Frontend:** `VITE_API_URL` — leave empty. `VITE_TURNSTILE_SITE_KEY` — optional. Cloudflare Pages requires `BACKEND_URL` as a production environment variable (the HTTPS origin of the Render API, without `/api`).

---

## 10. Deploy for free, step by step

| Part | Free host | How it runs |
|---|---|---|
| Database | **Neon** | Managed PostgreSQL |
| Backend | **Render** | Native Python runtime (`pip install` + `start.sh`) — no Docker |
| Frontend | **Cloudflare Pages** | Static files from `npm run build` |
| Photos | **Cloudinary** | Free plan |
| Email | **Brevo** | Free plan |

> Why Cloudflare Pages and not Vercel: Vercel's free Hobby plan is for personal, non-commercial use only, and a booking site is commercial. `frontend/vercel.json` is kept only in case you later move to Vercel Pro.

### Step 1 — GitHub
```bash
git init && git add . && git commit -m "TravelBuddy v1.1"
git branch -M main
git remote add origin https://github.com/<you>/travelbuddy.git
git push -u origin main
```

### Step 2 — Database (Neon)
neon.tech → **New project** (region: Singapore) → **Connect** → copy the `postgresql://…?sslmode=require` string. Tables are created automatically on every backend start.

### Step 3 — Backend (Render)
1. render.com → **New → Blueprint** → pick the repo (reads `render.yaml`).
2. Fill: `DATABASE_URL`, `ADMIN_PASSWORD`, `UPI_ID`, `FRONTEND_URL`, `CORS_ORIGINS` (your Pages URL from step 4), Cloudinary and Brevo keys.
3. **Apply**, then open `https://<service>.onrender.com/api/health` → `"db": true, "storage": "cloudinary"`.
4. Optional sample data, from your laptop:
   ```powershell
   cd backend; $env:DATABASE_URL="<neon-url>"; .\.venv\Scripts\python -m scripts.seed
   ```

### Step 4 — Frontend (Cloudflare Pages)
1. Cloudflare dashboard → your Pages project → **Settings → Variables and Secrets** → add `BACKEND_URL` with the HTTPS origin of your Render API, such as `https://travelbuddy-api.onrender.com` (no trailing path). Add it to both Production and Preview environments.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → pick the repo.
3. **Root directory** `frontend` · **Build command** `npm run build` · **Output directory** `dist`. Deploy.
4. Open `https://<project>.pages.dev` and `/admin`. If the URL differs from step 3, update `FRONTEND_URL` / `CORS_ORIGINS` on Render.
5. Verify `/robots.txt` and `/sitemap.xml`. The sitemap includes public routes and currently active trek slugs; it is generated using the deployed host and `BACKEND_URL`.

### Search engine readiness
Public pages set route-specific titles, descriptions, canonical URLs, Open Graph/Twitter cards and relevant structured data. Booking, checkout, admin and booking-lookup pages are marked `noindex`; `robots.txt` excludes private areas. Submit `/sitemap.xml` in Google Search Console and Bing Webmaster Tools after adding your production/custom domain.

The site currently uses client-side React rendering. Search engines that execute JavaScript can process the page metadata after render, but some crawlers and social preview bots may only see the generic HTML shell. For reliable per-page indexing and link previews, adopt server-side rendering or deploy-time prerendering before relying on organic search or social sharing.

### Step 5 — CI-gated deploys
Render → **Settings → Deploy Hook** → copy (keep it secret) → GitHub → **Settings → Secrets and variables → Actions** → `RENDER_DEPLOY_HOOK_URL`. Pushes to `main` now run tests first, then deploy the API. Cloudflare Pages redeploys the frontend on every push.

### Step 6 — Keep it awake
Render free services sleep after about 15 minutes idle and take up to a minute to wake. Add a free **UptimeRobot** monitor on `/api/health` every 5 minutes. Because the health check queries the database, it also keeps a Supabase project from pausing.

### Step 7 — Custom domain (optional, about ₹800–1,200/year)
Cloudflare Pages → **Custom domains** → add it. Update `FRONTEND_URL` and `CORS_ORIGINS` on Render.

### Checklist
- [ ] `/api/health` shows `"db": true` and `"storage": "cloudinary"`
- [ ] Admin login works; `/api/docs` returns 404
- [ ] Test booking end to end on a ₹1 batch, then cancel it
- [ ] Confirmation email arrives (check spam once)
- [ ] A photo upload in Admin → Photos appears on `/gallery`
- [ ] UptimeRobot is green
- [ ] Sample treks and artwork replaced with real ones

---

## 11. CI/CD pipeline

`.github/workflows/ci.yml` on every push and PR: **ruff lint → alembic upgrade + check + downgrade + upgrade → seed + admin scripts → pytest on PostgreSQL 16** and **typecheck → build** for the frontend. On `main`, the Render deploy hook fires only if both jobs pass. `alembic check` fails the build if a model changed without a migration.

Changing the database: edit `app/models`, run `alembic revision --autogenerate -m "describe change"`, review the file, commit.

---

## 12. Daily operations

- **New trek:** Treks → New trek → details, itinerary stops with altitudes, cover, lat/lng (right-click in Google Maps) → save → New batch → bookings open.
- **Verify a payment:** Payments to verify → match UTR + amount in your bank app → **Confirm** (customer is emailed) → **WhatsApp** for the pre-written message. No credit? **Reject** with a reason.
- **Before a trek:** Batches → download the participants CSV for trek leaders.
- **After a trek:** Photos → pick the batch → upload → share the Stories link in the group. Approve reviews under Stories.
- **Cancel a batch:** set it to *cancelled*, cancel each booking, refund by UPI.

---

## 13. Quality & verification

| Check | Result |
|---|---|
| Backend lint (ruff) | ✅ clean |
| Migrations up → check → down → up on PostgreSQL 16, and on SQLite | ✅ |
| Test suite on **PostgreSQL 16** | ✅ 41 passed (incl. 10 parallel bookings for 3 seats → exactly 3 succeed) |
| Test suite on SQLite | ✅ 40 passed, 1 Postgres-only test skipped |
| Frontend strict TypeScript check | ✅ 0 errors |
| Tailwind v4 theme compile | ✅ |
| Browser smoke test (Chromium) against the real API + PostgreSQL: home with seeded photos, photo wall + lightbox, booking + UPI QR + UTR, admin login, photo upload on local storage + set cover, confirm payment, cover live on trek page, mobile dark mode | ✅ all passed, 0 console errors |

> The npm registry wasn't reachable in the build sandbox, so the type-check and browser test used stand-ins for react-router, motion, sonner, lucide-react and qrcode.react. The real `npm run typecheck` + `npm run build` run in CI on your first push — treat a green CI run as the final sign-off.

---

## 14. Security

Admin: argon2 hashes, JWT in an HttpOnly + Secure + SameSite=Lax cookie, rate-limited login, no sign-up, every `/api/admin/*` route checked on the server. Guests: no accounts; 32-character private token per booking; lookup needs code **and** phone; phone masked on the ticket. Uploads: type allow-list, size caps, sanitised names, admin-only. Abuse: rate limits, optional Turnstile, server-side validation. Secrets live only in Render/Cloudflare/GitHub settings; `.env` and `backend/media/` are gitignored.

---

## 15. Next steps: Razorpay, WhatsApp API, Instagram ads

**Razorpay** (data model ready): backend endpoint to create a Razorpay order for the booking amount; webhook that verifies the signature and marks the booking `CONFIRMED` (the webhook is the source of truth); a **Pay ₹X** button on the ticket page with the UPI QR kept as fallback.

**Automatic WhatsApp** (WhatsApp Cloud API, direct from Meta, no middleman): send the confirmation template when the admin clicks Confirm, plus a trek-day reminder. Needs Meta Business verification, a phone number not already on the WhatsApp app, and approved templates. Utility messages to Indian numbers cost about ₹0.12 each. Until then, the admin's one-tap WhatsApp button costs nothing.

**Instagram ads:** add the Meta Pixel to the site and send a server-side **Purchase** event (Conversions API) when a booking is confirmed, so Meta optimises for real bookings; store `utm_*` tags with each booking for an "Ads" report in the admin; consider Click-to-WhatsApp ads (free 72-hour messaging window when you reply within 24 hours).

---

## 16. Troubleshooting

| Symptom | Fix |
|---|---|
| First request takes ~1 minute | Render was asleep — set up UptimeRobot |
| 503 on `/api/...` or `/sitemap.xml` in production | Set `BACKEND_URL` in the Cloudflare Pages Production and Preview environments, then redeploy |
| Refreshing `/treks/xyz` gives 404 | `frontend/public/_redirects` missing, or Pages root isn't `frontend` |
| Admin logs out immediately | `COOKIE_SECURE=true` over plain http; use HTTPS (keep `false` locally) |
| Photos page empty | `python -m scripts.seed` or upload your own |
| Photos vanished after deploy | Configure Cloudinary; local storage is wiped on Render |
| `asyncpg … ssl` errors | Paste the Neon URL unchanged |
| Emails not arriving | Verify the Brevo sender, check the key and spam |
| Forgot admin password | `python -m scripts.create_admin --username admin` with `DATABASE_URL` pointing at production |
| PowerShell won't run `dev.ps1` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |

---

## 17. Costs & limits

| Service | Plan | Cost | Main limit |
|---|---|---|---|
| Cloudflare Pages | Free | ₹0 | Commercial use allowed |
| Render | Free | ₹0 | Sleeps after ~15 min idle; 750 instance hours/month |
| Neon | Free | ₹0 | 1 GB storage per project |
| Cloudinary | Free | ₹0 | 25 credits/month, no pay-as-you-go |
| Brevo | Free | ₹0 | 300 emails/day, Brevo footer |
| Domain | optional | ~₹800–1,200/year | |

When daily bookings start, upgrading the Render instance is the first worthwhile spend — it removes cold starts with no code change.

## v1.2 growth features

Visitor identity is persisted in Redux `visitorSlice`; API data stays in `useApi`. Unknown public visitors must enter a valid name and mobile number before dismissing the required prompt; existing saved identities skip it. Successful identification shows a greeting/welcome dialog. `/privacy` explains collection. Admin `/admin/leads` supports search/status/notes/CSV/WhatsApp. `POST /api/leads` upserts by normalized phone; booking marks that lead converted. Purge preview: from backend run `python -m scripts.purge_leads --older-than-days 365 --dry-run`; omit `--dry-run` to delete non-converted leads older than the retention window.

Weekend flags are computed in IST and displayed on cards, date tiles, trek details and Home. Admin `/admin/coupons` manages global/per-trek group codes. `python -m scripts.seed_coupons` idempotently adds DUODUO (2, 5%), TRIOTRIO (3-4, 7%), BULKBULK (5+, 10%). Trek-specific codes override global codes, including disabled overrides. Delete soft-disables the code; existing bookings retain price/discount snapshots. `POST /api/coupons/quote` previews server pricing; order creation recalculates it under coupon locks. `GET /api/treks/{slug}/group-offers` lists offers.

Migration chain: `0001` -> `0002_growth_features` (lead/coupon/webhook tables and snapshot/provider columns) -> `0003_global_coupon_unique` (global code uniqueness). Production `start.sh` upgrades, creates the admin if missing, seeds defaults when `SEED_DEFAULT_COUPONS=true`, then starts Uvicorn. Never downgrade a live database without a backup.

New env vars: `LEAD_RETENTION_DAYS`, `SEED_DEFAULT_COUPONS`, `PAYMENT_PROVIDER`, `YOUPI_BASE_URL`, `YOUPI_MERCHANT_ID`, `YOUPI_API_KEY`, `YOUPI_WEBHOOK_SECRET`, `YOUPI_TIMEOUT_SECONDS`, `YOUPI_CREATE_PATH`, `YOUPI_STATUS_PATH`, `YOUPI_SIGNATURE_HEADER`, `YOUPI_TIMESTAMP_HEADER`, `YOUPI_WEBHOOK_TOLERANCE_SECONDS`, `YOUPI_RECONCILE_INTERVAL_SECONDS`. Defaults and secret placeholders are in `backend/.env.example` and `render.yaml`; no actual secrets were added.

Payment services live in `backend/app/services/payments/`; `api/webhooks.py` adds signed webhook and token-protected status routes. `/api/admin/payments/gateway` reports provider health metadata. Leads/coupons/gateway admin endpoints are in `api/admin_growth.py` behind `require_admin`. [YouPI configuration and rollback](YOUPI_INTEGRATION.md), [release checks](RELEASE_CHECKLIST_v1.2.md), and [file mapping](V1_2_IMPLEMENTATION.md) document the integration. Manual UPI remains the default.
