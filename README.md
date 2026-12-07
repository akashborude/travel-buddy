# TravelBuddy Tours & Treks — Booking Web App

Trek & backpacking booking site for the Sahyadri around Pune.
**Guests book without logging in** (name, email, phone at checkout) and pay by **UPI QR**; the **admin** verifies the payment and the guest gets an email + a one-tap WhatsApp confirmation. Runs on **free tiers (₹0/month)** with **no Docker required**.

| | |
|---|---|
| Frontend | React 19 · TypeScript · Vite · Tailwind CSS v4 · "Trekker's Field Journal" design (light + dark mode) |
| Backend | Python 3.12 · FastAPI · SQLAlchemy 2 (async) · Alembic |
| Database | **SQLite** on your laptop (zero setup) · **PostgreSQL on Neon** in production (Supabase also works) |
| Photos | Admin **Photo Library** + public **Photo Wall** · local disk while developing, **Cloudinary** in production |
| Free hosting | Cloudflare Pages (web) · Render (API) · Neon (DB) · Cloudinary (photos) · Brevo (email) |
| CI/CD | GitHub Actions: lint → migrations → tests on Postgres → typecheck → build → deploy |

📸 [`docs/PHOTOS.md`](docs/PHOTOS.md) — where every picture lives and how to upload yours
📘 [`docs/IMPLEMENTATION_AND_DEPLOYMENT.md`](docs/IMPLEMENTATION_AND_DEPLOYMENT.md) — architecture, settings, step-by-step free deployment
🧭 [`docs/FEATURE_IMPLEMENTATION_GUIDE.md`](docs/FEATURE_IMPLEMENTATION_GUIDE.md) — file-by-file code map and checklist for adding features

---

## Run locally (no Docker)

**You need:** Python 3.12+, Node.js 20.19+ (22 LTS recommended), Git.

### Windows (PowerShell)
```powershell
.\scripts\dev.ps1 setup     # venv + deps + SQLite DB + 10 sample treks with 60 photos + npm install
.\scripts\dev.ps1 admin     # create your admin login (asks for a password)
.\scripts\dev.ps1 api       # terminal 1 -> http://localhost:8000/api/docs
.\scripts\dev.ps1 web       # terminal 2 -> http://localhost:5173
```
> If PowerShell blocks the script: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

### macOS / Linux / Git Bash
```bash
make setup && make admin
make api    # terminal 1
make web    # terminal 2
```

**Admin login:** there is no sign-up page. `dev.ps1 admin` / `make admin` creates the account, or run
`python -m scripts.create_admin --username admin --password "YourStrongPass123!"` inside `backend/`.

### First 5 minutes
1. **http://localhost:5173** → pick a trek → *Book Now* → fill the form → scan the QR → enter any 12-digit number as UTR.
2. **http://localhost:5173/admin** → *Payments to verify* → **Confirm**. The ticket page gets the passport stamp.
3. **/admin/photos** → upload your own pictures → ⭐ set one as a trek cover → see it on the home page. Public wall: **/gallery**.

## Project layout
```
travelbuddy/
├─ backend/     FastAPI app, migrations, scripts (seed, create_admin), 41 tests, start.sh
├─ frontend/    React app, Tailwind theme, sample artwork, Cloudflare Pages functions (/api proxy)
├─ docs/        PHOTOS.md · IMPLEMENTATION_AND_DEPLOYMENT.md
├─ .github/workflows/ci.yml · render.yaml · Makefile · scripts/dev.ps1
└─ docker-compose.yml        optional - not needed
```

## Deploy for free (summary)
1. Push to **GitHub**.
2. **Neon** → new project (Singapore) → copy the connection string.
3. **Render** → *New → Blueprint* → this repo → fill `DATABASE_URL`, `ADMIN_PASSWORD`, `UPI_ID`, `FRONTEND_URL`, `CORS_ORIGINS`, Cloudinary + Brevo keys.
4. **Cloudflare Pages** → connect repo → root `frontend`, build `npm run build`, output `dist`. Set the `BACKEND_URL` environment variable to your Render API's HTTPS origin.
5. Verify `/robots.txt` and `/sitemap.xml`, then submit the sitemap in Search Console.
6. **UptimeRobot** (free) → ping `https://<render-app>/api/health` every 5 minutes.

Details and troubleshooting: [`docs/IMPLEMENTATION_AND_DEPLOYMENT.md`](docs/IMPLEMENTATION_AND_DEPLOYMENT.md).

## v1.2

Visitor leads, IST weekend badges, group coupons and optional YouPI hosted checkout are integrated. Manual UPI is the default. See [implementation and file mapping](docs/V1_2_IMPLEMENTATION.md), [deployment](docs/IMPLEMENTATION_AND_DEPLOYMENT.md), [YouPI setup](docs/YOUPI_INTEGRATION.md) and [release checklist](docs/RELEASE_CHECKLIST_v1.2.md).
