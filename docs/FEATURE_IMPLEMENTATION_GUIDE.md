# TravelBuddy Feature Implementation Guide

This guide is a codebase map for an AI agent or developer implementing a feature in TravelBuddy. It explains where the application lives, how its layers communicate, what each first-party implementation file owns, and which neighboring files usually need to change together.

For hosting instructions and environment-variable definitions, see [IMPLEMENTATION_AND_DEPLOYMENT.md](./IMPLEMENTATION_AND_DEPLOYMENT.md). For media-specific behavior, see [PHOTOS.md](./PHOTOS.md). For Redux and frontend state conventions, see [frontend-state.md](./frontend-state.md).

## Contents

1. [Product and technical overview](#1-product-and-technical-overview)
2. [Request and data flow](#2-request-and-data-flow)
3. [Adding a feature: implementation checklist](#3-adding-a-feature-implementation-checklist)
4. [File-by-file map](#4-file-by-file-map)
5. [Existing routes and feature ownership](#5-existing-routes-and-feature-ownership)
6. [Important conventions and constraints](#6-important-conventions-and-constraints)
7. [Domain model and business invariants](#7-domain-model-and-business-invariants)
8. [Backend and API design in practice](#8-backend-and-api-design-in-practice)
9. [Frontend integration, state, and admin shell](#9-frontend-integration-state-and-admin-shell)
10. [Database changes, tests, and delivery](#10-database-changes-tests-and-delivery)
11. [Feature recipes](#11-feature-recipes-choose-the-smallest-complete-vertical-slice)
12. [Commands for a coding agent](#12-commands-for-a-coding-agent)
13. [Suggested context prompt for another agent](#13-suggested-context-prompt-for-another-agent)

## 1. Product and technical overview

TravelBuddy is a trekking and trip booking application for the Sahyadri region.

- **Frontend:** React 19, TypeScript, Vite, React Router, Redux Toolkit/RTK Query, and Tailwind CSS v4.
- **Backend:** Python, FastAPI, async SQLAlchemy 2, Pydantic, and Alembic.
- **Persistent data:** SQLite is the local default; deployment is designed for PostgreSQL.
- **Media:** local files in development, Cloudinary when configured in production.
- **Public browsing:** visitors can view treks, batches, stories and photos without signing in.
- **Admin:** API routes are protected by a server-side admin dependency. The browser uses an HTTP-only cookie; hiding admin UI is not a substitute for API authorization.
- **Deployment:** the frontend is a Vite SPA. API and media requests are proxied to the FastAPI service by local Vite configuration or hosting functions.

The central data distinction is:

- A **Trek** is the durable product or destination (description, itinerary, cover, coordinates).
- A **Batch** is a dated run of that trek (dates, price, seats, pickup points, status).
- **Orders** and their items/participants represent bookings; payment state is attached separately.
- **Media** can be associated with a trek and/or batch.

## 2. Request and data flow

Typical read path:

1. A route component in `frontend/src/pages/` calls `api.get()` directly or uses `useApi()`.
2. `frontend/src/lib/api.ts` builds the configured API URL, sends cookie credentials, prevents browser caching, parses JSON, and normalizes errors.
3. Development Vite or the deployed proxy forwards `/api/...` to FastAPI.
4. A router in `backend/app/api/` validates input/output with `backend/app/schemas/__init__.py`, uses a SQLAlchemy session from `backend/app/core/db.py`, and may call a service.
5. `backend/app/services/serializers.py` builds shared API representations for treks, batches, and media.
6. The frontend mirrors those contracts in `frontend/src/lib/types.ts` and renders them through page and component files.

Typical write path:

1. A page owns transient form state locally unless it is genuinely shared application state.
2. The page calls the relevant `api.post()`, `api.patch()`, or `api.del()` method.
3. The backend router authenticates admin actions, validates a Pydantic request schema, applies domain rules, and commits through the session.
4. Successful frontend mutations clear stale in-memory API data where needed, then navigate, reload, or update visible state and notify the user.
5. If persistent data structure changes, add an Alembic migration; changing only a SQLAlchemy model does not update an existing production database.

The backend sets `Cache-Control: no-store` on `/api` responses; the frontend API helper also asks fetch not to use its HTTP cache. The custom `useApi` hook has a separate, optional in-memory cache: pass `{ cacheable: false }` for freshness-sensitive views and call `clearApiCache()` after mutations that may invalidate cached page data.

## 3. Adding a feature: implementation checklist

Use this as the default end-to-end checklist. Not every feature needs every layer; avoid adding unused layers.

### A. Trace existing patterns first

1. Identify the user-facing route in `frontend/src/App.tsx`.
2. Inspect a nearby page and its components; prefer extending an established pattern to adding a parallel framework.
3. Search the relevant endpoint, schema, model, and tests before writing new logic.
4. Identify whether the feature is public, admin-only, or both. Server-side authorization belongs on the backend.

### B. Define the contract and persistence

1. If data is persisted, add/change the SQLAlchemy model in `backend/app/models/__init__.py`.
2. Add request and response schemas in `backend/app/schemas/__init__.py`. Validate user-provided values there and keep create/update contracts deliberate.
3. Add an Alembic migration under `backend/alembic/versions/` for database schema changes. Preserve existing records and provide a meaningful downgrade where appropriate.
4. Mirror API data shapes in `frontend/src/lib/types.ts`; the file itself notes that it mirrors backend schemas.
5. For derived or shared response data, reuse or extend serializers in `backend/app/services/serializers.py` rather than hand-shaping inconsistent variants in multiple routes.

### C. Implement backend behavior

1. Put HTTP endpoints in the appropriate router:
   - `backend/app/api/public.py` for public catalog/content reads and public submissions.
   - `backend/app/api/admin.py` for authenticated operations and admin workflows.
   - `backend/app/api/orders.py` for customer booking/payment/lookup flows.
2. Use `Depends(get_db)` for database sessions and the existing admin dependency for privileged operations.
3. Put reusable domain behavior in `backend/app/services/`; keep route handlers focused on request orchestration and HTTP responses.
4. Preserve established rules: validate server-side, commit mutations, roll back on expected database integrity conflicts, and return meaningful HTTP errors. Do not silently convert failures into success-shaped data.
5. Add or update backend tests in `backend/tests/`, covering authorization, validation, persistence, and public visibility where relevant.

### D. Implement frontend behavior

1. Add or update the page under `frontend/src/pages/` and register it in `frontend/src/App.tsx`.
2. Use the existing API client (`api`) or data hook (`useApi`) instead of raw fetch calls. The API client includes cookie handling and shared error behavior.
3. Use page-local React state for forms, filters, and temporary UI. Use Redux only for state shared across routes or persisted preferences/cart state.
4. Reuse shared components in `frontend/src/components/` and field/feedback primitives in `frontend/src/components/ui/`.
5. For admin pages, add the page under `frontend/src/pages/admin/`, register the route inside the protected admin layout, and update its navigation in `frontend/src/pages/admin/AdminLayout.tsx` if it is a top-level admin destination.
6. Update cache state after writes: clear the `useApi` cache when relevant, reload the data or navigate intentionally, and show clear success/error feedback.
7. Add or update frontend tests in `frontend/tests/` for user-visible behavior and state changes.

### E. Verify

- Backend: from `backend/`, run `python -m ruff check .` and `python -m pytest -q` (or focused test selectors while iterating).
- Frontend: from `frontend/`, run `npm run typecheck`, `npm test`, `npm run test:store`, and `npm run build` as applicable.
- Database: apply migrations against a disposable/local database and check upgrade behavior; never use the production database for exploratory tests.
- UX: verify loading, empty, error, permission-denied, and success states appropriate to the new feature.
- Deployment: add new environment variables to the relevant example/configuration docs and deployment template without adding secret values.

## 4. File-by-file map

This catalog covers first-party source, tests, scripts, documentation, and runtime configuration. It intentionally excludes generated output (`node_modules`, `dist`, Python bytecode/cache directories), local database contents, and secret values.

### Repository root

| File | Responsibility |
|---|---|
| `README.md` | Product summary, local quick start, deployment overview, and links to the detailed docs. |
| `Makefile` | Unix-style shortcuts for setup, API/web development, tests, seeding, and admin creation. |
| `scripts/dev.ps1` | Windows PowerShell equivalents of the local setup, API, web, test, seed, photo, and admin commands. |
| `docker-compose.yml` | Optional local multi-service Docker environment; Docker is not required for normal development. |
| `render.yaml` | Render Blueprint for the API service, runtime commands, health check, and required environment variables. |
| `.gitignore` | Excludes local environments, secrets, generated assets, caches, and local media/database files from Git. |
| `.github/workflows/ci.yml` | CI workflow for checks and deployment orchestration. Review it when changing test/build commands or deployment prerequisites. |

### Backend application

#### Entrypoint, API routers, and dependencies

| File | Responsibility |
|---|---|
| `backend/app/__init__.py` | Marks `app` as a Python package. |
| `backend/app/main.py` | Creates the FastAPI application, configures lifecycle checks/migrations option, middleware, error formatting, health endpoint, API routers, and local media mount. |
| `backend/app/api/__init__.py` | Marks the API router package. |
| `backend/app/api/deps.py` | Shared API dependencies, including resolving and requiring the authenticated admin. |
| `backend/app/api/public.py` | Public endpoints for configuration, stats, gallery, trek list/detail, batch list/detail, and experience submission/listing. |
| `backend/app/api/admin.py` | Admin login/session endpoints and protected dashboard, trek, batch, order/payment, media, and experience management endpoints. |
| `backend/app/api/orders.py` | Customer booking creation, booking lookup/read, and payment submission endpoints. |

#### Core configuration and infrastructure

| File | Responsibility |
|---|---|
| `backend/app/core/__init__.py` | Marks `core` as a Python package. |
| `backend/app/core/config.py` | Typed environment settings, defaults, storage/database helpers, and PostgreSQL URL normalization for asyncpg. |
| `backend/app/core/db.py` | SQLAlchemy declarative base, async engine/session factory, engine options, and request-scoped database dependency. |
| `backend/app/core/security.py` | Admin password hashing/verification, signed access-token creation/validation, and auth cookie constants. |
| `backend/app/core/ratelimit.py` | Shared SlowAPI limiter configuration for rate-limited endpoints. |
| `backend/app/core/timeutil.py` | Shared UTC/IST time and date helpers used for booking deadlines, batch comparisons, and reporting. |

#### Models, schemas, and services

| File | Responsibility |
|---|---|
| `backend/app/models/__init__.py` | SQLAlchemy models and relationships for admins, treks, batches, media, customers, orders, items, participants, payments, and experiences. |
| `backend/app/schemas/__init__.py` | Pydantic API contracts, input validation, enums/literals, and response schemas. This is the backend side of the frontend type contract. |
| `backend/app/services/__init__.py` | Marks `services` as a Python package. |
| `backend/app/services/serializers.py` | Converts ORM objects to shared trek/batch/media response schemas and computes summary fields such as next available batch and seat count. |
| `backend/app/services/inventory.py` | Shared seat-counting and lazy expiration of unpaid orders; keeps availability derived from order records. |
| `backend/app/services/orders.py` | Booking creation, pricing/seat validation, payment submission, eager loading, and order response shaping. |
| `backend/app/services/links.py` | Builds UPI, WhatsApp, and public booking URLs and provides phone masking helpers. |
| `backend/app/services/email.py` | Brevo transactional email sending and HTML templates for payment, confirmation, rejection, and admin notifications. |
| `backend/app/services/storage.py` | Validates and stores media locally or in Cloudinary, inspects image dimensions, and deletes stored assets. |
| `backend/app/services/turnstile.py` | Verifies Cloudflare Turnstile tokens for spam protection. |

### Backend migrations, scripts, and tests

| File | Responsibility |
|---|---|
| `backend/alembic.ini` | Alembic configuration and migration logging settings. |
| `backend/alembic/env.py` | Connects Alembic to app settings/metadata and runs synchronous migration operations through the async database engine. |
| `backend/alembic/script.py.mako` | Template used by Alembic to generate migration files. |
| `backend/alembic/versions/0001_initial_schema.py` | Initial database schema revision. Add a new revision rather than editing this after it has been applied to shared databases. |
| `backend/start.sh` | Production container/service start sequence: migrate, create the initial admin if needed, then start Uvicorn. |
| `backend/scripts/__init__.py` | Marks backend maintenance scripts as a Python package. |
| `backend/scripts/create_admin.py` | Creates or bootstraps the admin account from command-line/environment input. |
| `backend/scripts/seed.py` | Idempotent sample trek/batch/media seed utility for development and controlled setup. |
| `backend/scripts/fix_coordinates.py` | Maintenance utility for correcting trek coordinate data. |
| `backend/tests/__init__.py` | Marks tests as a Python package. |
| `backend/tests/conftest.py` | Shared async test fixtures, isolated test database setup, API clients, and representative trek/batch data. |
| `backend/tests/test_api.py` | API-level behavior tests: auth, public/admin endpoints, treks, booking/payment lifecycle, and experiences. |
| `backend/tests/test_concurrency.py` | Tests concurrent booking and seat-availability safety. |
| `backend/tests/test_coordinates.py` | Tests coordinate-related behavior and validation. |
| `backend/tests/test_media.py` | Tests media upload, metadata, assignment, cover, and delete behavior. |
| `backend/tests/test_units.py` | Tests isolated utility behavior such as settings/URL normalization. |
| `backend/pyproject.toml` | Python project metadata, Ruff rules, and pytest defaults. |
| `backend/requirements.txt` | Runtime Python dependency list. |
| `backend/requirements-dev.txt` | Development/test dependencies layered over runtime dependencies. |
| `backend/Dockerfile` | Backend image build configuration for optional container deployment. |
| `backend/.dockerignore` | Files omitted from the backend Docker build context. |
| `backend/.env.example` | Names and safe example defaults for local backend settings; never put real credentials here. |

### Frontend bootstrap, routes, and shared state

| File | Responsibility |
|---|---|
| `frontend/src/main.tsx` | React entrypoint; mounts Redux, browser routing, application, global styles, and toaster. |
| `frontend/src/App.tsx` | Route table for public and admin pages; lazy-loads most route components. |
| `frontend/src/vite-env.d.ts` | TypeScript declarations for Vite environment variables. |
| `frontend/src/hooks/useApi.ts` | Lightweight request hook with loading/error state, optional in-memory path cache, reload/setData helpers, and cache clear operation. |
| `frontend/src/lib/api.ts` | Shared fetch client, base URL, cookies, no-store fetch behavior, JSON/error parsing, typed API methods, and URL helper. |
| `frontend/src/lib/types.ts` | Frontend API/domain types; keep aligned with `backend/app/schemas/__init__.py`. |
| `frontend/src/lib/constants.ts` | Shared frontend category, difficulty, mood, order-status presentation, and map defaults. |
| `frontend/src/lib/format.ts` | Display formatting and URL/image/slug utility functions. |
| `frontend/src/lib/cn.ts` | Conditional Tailwind class-name composition helper. |
| `frontend/src/lib/theme.tsx` | `useTheme` adapter around the Redux theme slice. |
| `frontend/src/lib/upload.ts` | Frontend media upload helper and upload constraints/progress integration. |
| `frontend/src/store/index.ts` | Configures Redux store, reducers/middleware, persisted cart/theme initialization, and browser preference synchronization. |
| `frontend/src/store/hooks.ts` | Typed Redux dispatch and selector hooks. |
| `frontend/src/store/cartSlice.ts` | Cart state, local-storage hydration/validation, cart reducers, and derived cart totals. |
| `frontend/src/store/configApi.ts` | RTK Query endpoint/cache for public runtime configuration, implemented through the shared API client. |
| `frontend/src/store/cart.tsx` | Cart UI/context adapter and hooks used by the backpack button/drawer and booking pages. |
| `frontend/src/store/config.tsx` | Public configuration hook/adapter with existing fallback behavior. |
| `frontend/src/store/themeSlice.ts` | Theme preference Redux slice and theme type. |
| `frontend/src/styles/globals.css` | Global Tailwind setup, design tokens, theme variables, typography, and application-wide styles. |

### Frontend route pages

| File | Responsibility |
|---|---|
| `frontend/src/pages/Home.tsx` | Public landing page with trek discovery, live public stats, featured content, map, and past-trip sections. |
| `frontend/src/pages/Treks.tsx` | Public trek catalogue with search, category filtering, and list/map presentation. |
| `frontend/src/pages/TrekDetail.tsx` | Trek detail, itineraries, batches, gallery, reviews, and add-to-cart/booking interactions. |
| `frontend/src/pages/Checkout.tsx` | Cart review and customer/participant checkout form; submits an order to the backend. |
| `frontend/src/pages/Booking.tsx` | Booking status/ticket view and payment submission flow using a public booking token. |
| `frontend/src/pages/FindBooking.tsx` | Guest booking recovery form using booking code and phone. |
| `frontend/src/pages/Stories.tsx` | Public experiences/stories listing. |
| `frontend/src/pages/BatchStory.tsx` | Reunion/story detail for a past batch, with related photos and booking links. |
| `frontend/src/pages/PhotoWall.tsx` | Public paginated/filterable photo wall and photo viewer. |
| `frontend/src/pages/NotFound.tsx` | Public not-found page. |

### Frontend shared components

| File | Responsibility |
|---|---|
| `frontend/src/components/layout/PublicLayout.tsx` | Shared public-site shell, navigation, footer, and global cart/layout elements around nested public routes. |
| `frontend/src/components/layout/Logo.tsx` | Reusable brand mark/link. |
| `frontend/src/components/layout/ThemeToggle.tsx` | User-facing light/dark theme switch. |
| `frontend/src/components/layout/BackpackButton.tsx` | Cart/backpack launcher and item count. |
| `frontend/src/components/layout/BackpackDrawer.tsx` | Slide-out cart review and cart actions. |
| `frontend/src/components/trek/TrekCard.tsx` | Trek and past-batch cards used by public discovery pages. |
| `frontend/src/components/trek/TrekBits.tsx` | Reusable trek/category/difficulty badges, pricing, seat/pax controls, and batch selection UI. |
| `frontend/src/components/trek/TrailMap.tsx` | Leaflet map visualization for trek locations and map-based discovery. |
| `frontend/src/components/trek/ElevationProfile.tsx` | Itinerary elevation visualization on trek detail pages. |
| `frontend/src/components/booking/Countdown.tsx` | Countdown display for the payment/seat-hold deadline. |
| `frontend/src/components/booking/Turnstile.tsx` | Client integration for the Cloudflare Turnstile challenge. |
| `frontend/src/components/booking/UpiPayCard.tsx` | UPI QR/payment instructions, UTR/proof submission, and payment state UI. |
| `frontend/src/components/journal/Journal.tsx` | Shared visual primitives for the field-journal design (paper cards, headings, polaroids, stamps, cover images, and ticket stubs). |
| `frontend/src/components/journal/Lightbox.tsx` | Reusable image/media lightbox with navigation and optional contextual footer. |
| `frontend/src/components/ui/Button.tsx` | Shared button variants, sizes, classes, and button styling helper. |
| `frontend/src/components/ui/Feedback.tsx` | Shared loading, error, empty-state, and badge primitives. |
| `frontend/src/components/ui/Field.tsx` | Shared form input, select, textarea, labels, and input class styles. |

### Frontend admin pages

| File | Responsibility |
|---|---|
| `frontend/src/pages/admin/AdminLayout.tsx` | Admin authentication gate via `/admin/me`, protected nested route shell, nav links/count badges, logout, `AdminContext`, `useAdmin`, and `AdminTitle`. New admin routes should normally be nested under this shell; add a nav entry here for a new top-level admin section. |
| `frontend/src/pages/admin/Login.tsx` | Admin login form and successful-login navigation. |
| `frontend/src/pages/admin/Dashboard.tsx` | Admin operational overview and dashboard metrics. |
| `frontend/src/pages/admin/Treks.tsx` | Trek list and archive/restore actions. |
| `frontend/src/pages/admin/TrekEditor.tsx` | Create/edit trek form, itinerary editor, coordinate fields, cover upload/library selection, and trek mutation requests. |
| `frontend/src/pages/admin/Batches.tsx` | Batch list/filter and create/edit batch form, including seats, dates, status, and pickup points. |
| `frontend/src/pages/admin/Orders.tsx` | Searchable/paginated booking management list and order actions. |
| `frontend/src/pages/admin/OrderCard.tsx` | Shared admin order presentation/actions used by order and payment workflows. |
| `frontend/src/pages/admin/Payments.tsx` | Admin payment verification queue and confirm/reject workflows. |
| `frontend/src/pages/admin/MediaLibrary.tsx` | Admin photo/video library, upload, filters, assignment, cover selection, and media management UI. |
| `frontend/src/pages/admin/Experiences.tsx` | Admin review/story moderation. |
| `frontend/src/pages/admin/LocationPicker.tsx` | Map-based coordinate selection used by trek editing. |

### Frontend tests, build, and hosting

| File | Responsibility |
|---|---|
| `frontend/tests/store.test.mjs` | Node tests for Redux store state/persistence behavior. |
| `frontend/tests/api-refresh.test.tsx` | Tests refresh-sensitive API/UI behavior. |
| `frontend/tests/location-picker.test.tsx` | Tests the map coordinate picker interaction. |
| `frontend/package.json` | Frontend dependency manifest and development/test/build scripts. |
| `frontend/package-lock.json` | Locked frontend dependency graph; update through npm when dependencies change. |
| `frontend/tsconfig.json` | Strict TypeScript compiler settings and `@/` source alias. |
| `frontend/vite.config.ts` | Vite plugins, `@` alias, local `/api` and `/media` proxy, and production chunk configuration. |
| `frontend/vitest.config.ts` | Vitest configuration for frontend tests. |
| `frontend/index.html` | SPA HTML shell, metadata, and early theme setup before React render. |
| `frontend/Dockerfile` | Optional frontend container build/serve setup. |
| `frontend/nginx.conf` | Nginx routing/proxy behavior used by the frontend container setup. |
| `frontend/vercel.json` | Vercel SPA and API/media rewrite configuration. |
| `frontend/.env.example` | Safe frontend environment variable template (including optional API base URL). |
| `frontend/.dockerignore` | Files omitted from frontend Docker build context. |
| `frontend/functions/api/[[path]].ts` | Cloudflare Pages Function forwarding `/api/*` to FastAPI while preserving same-origin browser requests/cookies. |
| `frontend/functions/media/[[path]].ts` | Cloudflare Pages Function forwarding `/media/*` to the backend media service. |
| `frontend/public/_redirects` | Cloudflare Pages SPA fallback routing configuration. |
| `frontend/public/manifest.webmanifest` | Installable web-app metadata. |
| `frontend/public/robots.txt` | Search engine crawling policy. |
| `frontend/public/favicon.svg` | Browser tab/site icon. |
| `frontend/scripts/make-seed-photos.mjs` | Generates the illustrated seed-photo SVG assets. |

### Frontend visual assets

These are static assets, not business logic. Update their references in the UI when replacing or adding visual themes.

| File(s) | Responsibility |
|---|---|
| `frontend/public/textures/paper-light.svg` | Light theme paper texture. |
| `frontend/public/textures/paper-dark.svg` | Dark theme paper texture. |
| `frontend/public/seed-photos/camp-night.svg` | Sample camping scene used by seed/demo content. |
| `frontend/public/seed-photos/coast-beach.svg` | Sample beach scene used by seed/demo content. |
| `frontend/public/seed-photos/flower-plateau.svg` | Sample flower plateau scene used by seed/demo content. |
| `frontend/public/seed-photos/forest-stream.svg` | Sample forest stream scene used by seed/demo content. |
| `frontend/public/seed-photos/fort-sunrise.svg` | Sample fort sunrise scene used by seed/demo content. |
| `frontend/public/seed-photos/ghat-road.svg` | Sample mountain road scene used by seed/demo content. |
| `frontend/public/seed-photos/group-ridge.svg` | Sample group-on-ridge scene used by seed/demo content. |
| `frontend/public/seed-photos/jungle-trail.svg` | Sample jungle trail scene used by seed/demo content. |
| `frontend/public/seed-photos/monsoon-valley.svg` | Sample monsoon valley scene used by seed/demo content. |
| `frontend/public/seed-photos/summit-clouds.svg` | Sample summit/cloud scene used by seed/demo content. |
| `frontend/public/seed-photos/trail-steps.svg` | Sample trail scene used by seed/demo content. |
| `frontend/public/seed-photos/waterfall.svg` | Sample waterfall scene used by seed/demo content. |

### Documentation files

| File | Responsibility |
|---|---|
| `docs/FEATURE_IMPLEMENTATION_GUIDE.md` | This codebase map and end-to-end feature checklist for future agents. |
| `docs/IMPLEMENTATION_AND_DEPLOYMENT.md` | Architecture, API overview, configuration, local setup, deployment, and operations. |
| `docs/PHOTOS.md` | Media storage, photo workflow, and photo troubleshooting. |
| `docs/frontend-state.md` | Redux ownership, persistence rules, hooks, and frontend state testing guidance. |

## 5. Existing routes and feature ownership

### Public browser routes

| Route | Page | Primary API area |
|---|---|---|
| `/` | `Home.tsx` | Public stats, treks, batches, experiences. |
| `/treks` | `Treks.tsx` | Public trek list. |
| `/treks/:slug` | `TrekDetail.tsx` | Trek detail, related batches, media, experiences, order creation entry. |
| `/stories` | `Stories.tsx` | Public experiences. |
| `/stories/:id` | `BatchStory.tsx` | Batch detail, gallery, and stories. |
| `/gallery` | `PhotoWall.tsx` | Public media gallery. |
| `/checkout` | `Checkout.tsx` | Order creation. |
| `/booking/:token` | `Booking.tsx` | Booking status and payment flow. |
| `/find-booking` | `FindBooking.tsx` | Booking lookup by code and phone. |

### Admin browser routes

Admin paths other than `/admin/login` render inside `AdminLayout.tsx`, which verifies the session through `/admin/me`.

| Route | Page | Primary API area |
|---|---|---|
| `/admin/login` | `Login.tsx` | Admin login/logout. |
| `/admin` | `Dashboard.tsx` | Dashboard metrics. |
| `/admin/payments` | `Payments.tsx` | Payment verification. |
| `/admin/orders` | `Orders.tsx` | Booking search and management. |
| `/admin/treks` | `Treks.tsx` | Trek management list. |
| `/admin/treks/new`, `/admin/treks/:id` | `TrekEditor.tsx` | Trek create/edit. |
| `/admin/batches` | `Batches.tsx` | Batch management. |
| `/admin/photos` | `MediaLibrary.tsx` | Media management. |
| `/admin/experiences` | `Experiences.tsx` | Story moderation. |

### Backend API route groups

All API paths are mounted under `/api` by `backend/app/main.py`.

| Router | Path group | Main responsibilities |
|---|---|---|
| `backend/app/api/public.py` | `/config`, `/stats`, `/gallery`, `/treks`, `/batches`, `/experiences` | Public site data and public experience submissions. |
| `backend/app/api/orders.py` | `/orders` | Create bookings, fetch booking by token, submit payment, find booking. |
| `backend/app/api/admin.py` | `/admin` | Login/session, dashboard, treks, batches, orders, media, and moderation. Login routes use a separate router; the management router is protected by `require_admin`. |

## 6. Important conventions and constraints

### Contracts

- When changing API input/output, inspect and update both the Pydantic schemas (`backend/app/schemas/__init__.py`) and frontend types (`frontend/src/lib/types.ts`).
- Preserve response consistency by reusing schema/serializer helpers.
- API validation is authoritative; browser validation is only a usability aid.

### Database

- Model definitions live in `backend/app/models/__init__.py`; migration history lives in `backend/alembic/versions/`.
- Add a new migration for a schema change. Do not rely on `create_all()` in production.
- Keep transactions and integrity conflict handling explicit.
- Production must use persistent PostgreSQL. A local SQLite file or ephemeral host filesystem is not a durable production data strategy.

### Authorization and privacy

- Protect admin API routes on the server with the existing admin dependency.
- Admin authentication is cookie-based. Keep the same-origin proxy setup in mind when changing deployment routing.
- Do not put credentials, tokens, private booking data, or sensitive config in frontend code or public static assets.

### State and caching

- Keep transient form/filter state local to the page.
- Use Redux for cross-route state such as the backpack cart and theme; follow `docs/frontend-state.md`.
- `useApi` cache is distinct from RTK Query cache. Choose freshness behavior deliberately, clear invalidated data after mutations, and avoid duplicating cache layers for a new feature without need.
- `frontend/src/lib/api.ts` is the shared fetch boundary. Use it for normal API calls so cookies and error behavior remain consistent.

### Reuse and UX

- Prefer shared visual primitives in `components/ui`, `components/trek`, `components/booking`, and `components/journal`.
- Include loading, error, empty, and success behavior as relevant.
- Follow established notification patterns with `sonner`.
- Keep admin operations and public display in sync when a feature affects both.

## 7. Domain model and business invariants

The database schema is the durable source of truth. A UI label or a client-side value is never sufficient authority for a booking, payment, seat count, role, or price.

### Entity relationships

```mermaid
erDiagram
  TREK ||--o{ BATCH : schedules
  TREK ||--o{ MEDIA : illustrates
  TREK ||--o{ EXPERIENCE : receives
  BATCH ||--o{ MEDIA : documents
  BATCH ||--o{ EXPERIENCE : contextualizes
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_ITEM : contains
  BATCH ||--o{ ORDER_ITEM : booked_for
  ORDER_ITEM ||--o{ PARTICIPANT : names
  ORDER ||--o{ PAYMENT : records
```

The diagram is conceptual: optional foreign keys such as `Media.trek_id`, `Media.batch_id`, and `Experience.batch_id` may be null. The authoritative declarations and delete behavior are in `backend/app/models/__init__.py`.

| Entity | Ownership and behavior | Change with care |
|---|---|---|
| `Trek` | Long-lived public catalogue record; has a unique slug, descriptive fields, optional coordinates, itinerary JSON, cover URL, featured flag, and archive flag. | Archive is a soft hide from public catalogue routes. Do not equate archive with deletion or cascade away a customer's order history. A slug change affects public URLs and links. |
| `Batch` | One scheduled departure for a trek; owns date range, batch price, capacity, pickup points, notes, and open/closed/cancelled status. | A trek's base price is descriptive/default data; checkout uses the selected batch's price. Existing bookings prevent deleting a batch and constrain reducing capacity. |
| `Media` | Media metadata and storage reference. It can be linked to a trek, a batch, or neither while unassigned. The actual file is stored separately. | Database row and file are separate resources. Reuse the storage service and existing delete/cover logic; do not assume deleting a DB row automatically deletes its object. |
| `Experience` | A submitted review/story associated with a trek and optionally a batch. New public submissions are held for moderation. | Public listing should show only approved records. Admin moderation must remain protected. |
| `Customer` | Contact identity reused by normalized phone number; customers do not have login accounts. | Avoid logging or exposing contact data in public responses. |
| `Order` | Booking header containing customer, unique human-readable code, unguessable public token, amount, status, and hold deadline. | Public token is a bearer credential for the booking page. Keep it private and use it only in the intended customer flow. |
| `OrderItem` | Snapshot of one batch selection, pax, pickup point, and unit price at booking time. | Do not recalculate old booking totals from current batch prices. |
| `Participant` | Traveller details attached to one order item. | The API validates participant count against pax; preserve this relationship when changing checkout fields. |
| `Payment` | Payment attempt/record, including UTR, proof URL, amount, method, and review status. | A submitted UTR is not equivalent to a verified payment. Preserve the admin review lifecycle and duplicate-UTR protection. |
| `Admin` | Staff identity and password hash used for server-side authorization. | Passwords are never stored as plaintext. A frontend route is not an authorization boundary. |

### Booking lifecycle and seat rules

The current manual UPI flow is:

```text
checkout -> PENDING_PAYMENT -> PAYMENT_SUBMITTED -> CONFIRMED
                                |                    |
                                +-> REJECTED         +-> CANCELLED
PENDING_PAYMENT -> EXPIRED -> PAYMENT_SUBMITTED (late payment is flagged for admin review)
```

- Creating an order recalculates its amount from the selected batch prices on the server. The values in the browser cart are display-only.
- Open, future batches are checked at order creation. The order's participants must match the requested pax.
- PostgreSQL batch rows are selected `FOR UPDATE` during booking to serialize competing reservations. The PostgreSQL-only concurrency test verifies the last-seat behavior.
- `PENDING_PAYMENT`, `PAYMENT_SUBMITTED`, and `CONFIRMED` orders occupy seats; stale unpaid holds are expired lazily through `expire_stale_orders()`, not by a scheduled job.
- A payment submission is not final confirmation. Admin confirmation and rejection change the order/payment lifecycle and trigger notification work.
- Late payment submission after expiry is accepted so that a customer's payment is not silently discarded; when seats are no longer available, an admin note flags the follow-up.
- Amounts are integer rupees. Keep rounding/currency conversion out of new client-side business rules.

Before changing one of these rules, inspect `backend/app/services/orders.py`, `backend/app/services/inventory.py`, the order routes, admin order actions, the schemas, and both API/concurrency tests. A small visual change can unintentionally alter booking integrity if it changes the wrong price or availability source.

## 8. Backend and API design in practice

### Router boundaries and current HTTP surface

The path shown below is relative to `/api`. The actual route decorators, request models, response models, rate limits, and status codes are defined in the router; use those as the implementation authority if this table and code ever differ.

| Method | Path | Access | Contract / behavior |
|---|---|---|---|
| `GET` | `/health` | Public operational check | Reports service/database health, environment, and media storage mode. |
| `GET` | `/config`, `/stats` | Public | Runtime business config and aggregate public counters. |
| `GET` | `/treks`, `/treks/{slug}` | Public | Trek catalogue/detail. Detail enriches the trek with related batches, media, and approved experiences. |
| `GET` | `/batches`, `/batches/{batch_id}` | Public | Upcoming/past batches and batch story/gallery details. |
| `GET` | `/gallery` | Public | Image wall, optionally filtered by trek slug and bounded pagination parameters. |
| `GET`, `POST` | `/experiences` | Public | Approved experience listing and rate-limited story submission. New submissions require moderation. |
| `POST` | `/orders` | Public, rate-limited | Validates Turnstile and booking data, checks seats, computes total, then creates the order. |
| `GET` | `/orders/{token}` | Bearer token | Reads the customer's booking without exposing admin-only order details. |
| `POST` | `/orders/{token}/payment` | Bearer token, rate-limited | Accepts a UTR and optional payment-proof image; does not itself confirm payment. |
| `POST` | `/orders/lookup` | Public, rate-limited | Resolves a booking code plus normalized phone to the public booking token. |
| `POST` | `/admin/login`, `/admin/logout` | Public session actions | Establishes or clears the HTTP-only session cookie. Login attempts are rate-limited. |
| `GET` | `/admin/me` | Admin cookie or supported bearer token | Returns the authenticated admin identity. |
| `GET` | `/admin/dashboard` | Admin | Computes operational counts and summary metrics. |
| `GET`, `POST`, `PATCH`, `DELETE` | `/admin/treks`, `/admin/treks/{id}` | Admin | Trek list/detail/create/update/archive. `POST /admin/treks/{id}/restore` restores a soft-archived trek. |
| `GET`, `POST`, `PATCH`, `DELETE` | `/admin/batches`, `/admin/batches/{id}` | Admin | Manage batches; `GET /admin/batches/{id}/participants.csv` downloads a participant export. |
| `GET` | `/admin/orders`, `/admin/orders/{id}` | Admin | Search/paginate and inspect customer bookings. |
| `POST` | `/admin/orders/{id}/confirm`, `/reject`, `/cancel` | Admin | Apply the respective administrative order decision. |
| `GET` | `/admin/storage`, `/admin/media` | Admin | Storage status and paginated/filterable media library. |
| `POST` | `/admin/media/upload`, `/admin/media` | Admin | Upload files or register an allowed URL as media. |
| `PATCH`, `DELETE` | `/admin/media/{id}` | Admin | Change media metadata/assignment or delete media and its stored object. |
| `POST` | `/admin/media/{id}/set-cover` | Admin | Applies a media item as the cover for its associated/selected trek. |
| `GET`, `PATCH`, `DELETE` | `/admin/experiences`, `/admin/experiences/{id}` | Admin | Review and moderate submitted stories. |

All management endpoints on the admin router receive `Depends(require_admin)` at router construction time. Login/session routes are deliberately mounted separately because an unauthenticated user must be able to log in. When adding a protected endpoint, prefer the existing protected router rather than placing an endpoint on the auth router.

### Request validation, responses, and errors

- Pydantic request schemas define accepted types, bounds, literals, defaults, and cross-field checks. Add validation at the schema/domain boundary, not just as HTML attributes.
- FastAPI response models filter and document output. Return the declared shape; do not return ORM-only fields or private columns accidentally.
- `backend/app/main.py` converts FastAPI request validation errors into a simple `detail` message and a structured `errors` list. The frontend client handles `detail` and HTTP/network errors through `ApiError`.
- Use `404` for missing resources, `401` for missing/invalid admin authentication, `409` for conflicts with existing state (for example, duplicate slug, unavailable seats, invalid order transition), and `422` for invalid input, consistent with the neighboring route.
- Use `204` for successful delete/logout endpoints where the route declares no response body.
- Preserve explicit database commit/rollback behavior. Catch only expected exceptions where the route can give a meaningful recovery response; do not turn an unexpected database or provider failure into a successful response.
- Avoid returning stack traces, secrets, private booking tokens, full phone numbers, or internal storage credentials.

### Async database and transaction conventions

- API handlers receive an `AsyncSession` through `Depends(get_db)`. Do not create a second unscoped session inside a request handler unless a service contract explicitly requires it.
- The session factory has `expire_on_commit=False`. Where code requires fresh relationship state after updates, inspect current patterns such as `populate_existing` and explicit reloads.
- SQLAlchemy relationships can trigger additional queries. Use explicit `selectinload()` for known response relationships and service serializers for shared response enrichment; avoid accidental async lazy-loading while serializing.
- Commit before returning a success response that promises a mutation is durable. Roll back after an expected `IntegrityError` before reusing the session.
- Cross-row invariants that can race (especially seat capacity) need a transaction-level/database strategy, not just a prior `SELECT` check.
- Do not add logic that assumes SQLite has PostgreSQL row-locking semantics. The concurrency test deliberately skips when the configured test DB is not PostgreSQL.

## 9. Frontend integration, state, and admin shell

### Component responsibilities

- `main.tsx` mounts the Redux provider, router, app, and toaster once. Route registration and lazy-loading belong in `App.tsx`.
- Route pages orchestrate data fetching, local interaction state, layout, and mutations. Shared reusable visual behavior belongs in a component under the relevant domain folder.
- A page should not duplicate API base URL, cookie, error parsing, toast, or domain formatting behavior already supplied by shared helpers.
- Shared API response types are compile-time contracts only. TypeScript does not validate JSON at runtime; backend Pydantic validation and response models remain authoritative.

### Data loading and freshness

There are two distinct client data mechanisms:

1. `frontend/src/hooks/useApi.ts` is a small hook used for most page-specific data. It manages loading/error state, can cache values by exact request path in memory, and exposes `reload()`, `setData()`, and `clearApiCache()`.
2. `frontend/src/store/configApi.ts` uses RTK Query for public runtime configuration. `useConfig()` is its adapter and provides a fallback while config is unavailable.

The current `useApi` behavior also refreshes on browser focus, retains current-route data during a refresh, avoids showing a previous route's data for a new path, and invalidates outstanding responses when `clearApiCache()` is called. These details are implementation behavior, not a reason to add another cache system.

For a mutation that changes visible data:

1. Await the mutation response; handle a rejected request visibly.
2. Clear the in-memory API cache if other pages/hooks may display affected values.
3. Reload the current list or update local state intentionally.
4. If a separate RTK Query endpoint is affected, use its invalidation/refetch mechanism; `clearApiCache()` does not invalidate RTK Query's independent cache.
5. Consider browser-focus refresh for cross-tab admin/public updates; do not rely on it as the sole refresh guarantee.

The backend response header and `fetch(..., { cache: 'no-store' })` address HTTP/browser caching. They do not clear React state, Redux state, RTK Query cache, or any third-party CDN configured outside this repository.

### State ownership

| State kind | Preferred owner | Existing example |
|---|---|---|
| Field input, open modal, filter, pagination, upload progress | Page/component React state | Trek editor and media library. |
| State needed across multiple routes or sessions | Redux Toolkit, with persistence only when intentional | Backpack cart and theme. |
| Shared server response with lifecycle/caching needs | RTK Query when appropriate; otherwise `useApi` for simpler page data | Public config uses RTK Query; trek pages use `useApi`. |
| Database truth | Backend database/service | Batch price, inventory, order status, admin identity. |

Never persist server authority such as admin identity, payment verification, seat availability, final booking prices, or secret configuration in local storage. The cart deliberately persists display information; checkout revalidates the actual batch and price on the server.

### Admin shell and navigation

To add a top-level admin area:

1. Create the page under `frontend/src/pages/admin/`.
2. Lazy-import it in `frontend/src/App.tsx`.
3. Add its nested path under the `/admin` route element using `AdminLayout`.
4. Add a `NAV` entry in `frontend/src/pages/admin/AdminLayout.tsx` if it should appear in the sidebar.
5. Add a count badge only if the dashboard response already has an appropriate server-owned count or you deliberately extend its schema/route and frontend type.
6. Add the API endpoint under the server-protected management router and test unauthenticated access.

`AdminLayout` verifies `/admin/me` before rendering the nested outlet. The cookie is HTTP-only; page code should not read or store its value. The layout's dashboard count request is ancillary; failure to load counts should not grant or revoke access.

## 10. Database changes, tests, and delivery

### Safe schema-change workflow

1. Confirm whether the feature actually needs persistent storage. Do not add a table for data that is derived or belongs in existing JSON/relationships without a clear reason.
2. Define model constraints and relationships, including nullability, unique/index constraints, foreign-key deletion behavior, and timestamps.
3. Add a new migration under `backend/alembic/versions/`. Never rewrite an already-shared migration to make it appear as though a deployed schema never existed.
4. Review the migration's `upgrade()` and `downgrade()` manually. Alembic autogeneration is a proposal, not proof of safe behavior.
5. Apply the migration on a disposable/local database and run `alembic check` to detect model/schema drift.
6. Add tests for both expected data behavior and migration compatibility as appropriate.
7. Ensure production boot continues to run `alembic upgrade head` before starting the API.

Use the migration environment to understand async engine/dialect behavior. SQLite migrations use batch rendering for operations that SQLite cannot perform directly; production uses PostgreSQL. Avoid migrations that load unbounded rows into Python or assume an empty production database.

### Test design by layer

| Layer | Test location / style | What it should prove |
|---|---|---|
| Pure validation/formatting | `backend/tests/test_units.py` or a focused frontend unit test | Boundary inputs, normalization, deterministic formatting, and error cases. |
| API contract | `backend/tests/test_api.py` | Status, response shape, auth, invalid input, and persistence visible through a subsequent request. |
| Database invariant | Focused backend test, optionally against PostgreSQL | Relationships, uniqueness, lifecycle transitions, and conflicting writes. |
| Concurrency | `backend/tests/test_concurrency.py` | Concurrent operations cannot violate inventory/uniqueness rules under PostgreSQL locking semantics. |
| Media storage and metadata | `backend/tests/test_media.py` | File validation, provider metadata, assignment, cover propagation, and delete behavior. |
| React hook/UI | `frontend/tests/*.test.tsx` with Testing Library/Vitest | User-visible rendering, request refresh, interactions, and errors. |
| Redux reducers/state | `frontend/tests/store.test.mjs` using Node's test runner | Pure reducer invariants and resilient persistence hydration. |

Use the existing test fixtures in `backend/tests/conftest.py`; they create an isolated database, an admin client, and standard trek/batch fixtures. Do not point test runs at a production `DATABASE_URL`.

### Current CI expectations

The checked-in workflow at `.github/workflows/ci.yml` runs:

- Backend: Ruff, PostgreSQL migration upgrade/check/downgrade/re-upgrade, seed/admin script checks, and pytest on PostgreSQL.
- Frontend: dependency installation, TypeScript typecheck, and Vite production build.
- Render API deployment: only after successful jobs on a push to `main`, and only when its deploy-hook secret is configured.
- Cloudflare Pages: deployed by its connected Git integration, not by a workflow step in this repository.

Frontend Vitest and Node store tests are available as local scripts, but the current workflow shown here does not invoke them. If a feature depends on those tests being a merge gate, update the workflow explicitly rather than assuming they ran.

## 11. Feature recipes: choose the smallest complete vertical slice

### Recipe A: presentation-only change

Examples: adjust a card layout, improve a label, add a loading state.

1. Identify all components/pages rendering that presentation, not just the first search result.
2. Reuse existing primitives and theme tokens.
3. Add a focused frontend test if behavior or accessibility changed.
4. Run typecheck, relevant tests, and build.
5. No backend/schema/migration change is needed unless the new presentation requires data the API does not expose.

### Recipe B: expose an existing field in a new public view

1. Check whether the endpoint's response schema already includes the field.
2. If present, update the relevant TypeScript type if needed and render it in the page/component.
3. If missing, inspect the model, public serializer, response schema, and current API tests before extending them.
4. Confirm the value is safe for anonymous access; do not reuse an admin response schema for a public endpoint if it contains private data.
5. Test the public response and rendered behavior.

### Recipe C: add an admin-managed feature backed by existing data

1. Find the existing model, admin router, schema, and serializer responsible for that data.
2. Add/adjust the protected endpoint, not a new unprotected route that happens to be linked only from admin UI.
3. Add the admin page, `App.tsx` nested route, and `AdminLayout.tsx` navigation entry if appropriate.
4. After mutation, invalidate relevant frontend data and provide confirmation/error feedback.
5. Test both authorized success and unauthenticated rejection, plus the public effect if it changes public output.

### Recipe D: add a new persisted entity or column

1. Decide ownership and deletion rules; draw the relationship to existing entities before coding.
2. Add SQLAlchemy model and constraints.
3. Add Pydantic schemas with bounded input and safe output.
4. Generate/review a new Alembic revision and verify both upgrade and downgrade.
5. Add or extend a service when the domain operation is reused or has meaningful business rules.
6. Add route(s), frontend types, page/components, and tests.
7. Consider old records, default/backfill behavior, deployment ordering, and rollback before production release.

### Recipe E: add a customer booking/payment capability

1. Trace the existing booking lifecycle and service; do not create an alternate code path that skips price, capacity, expiration, or duplicate-payment checks.
2. Decide whether this is an order operation or provider integration. Keep provider-specific verification separate from the generic order state transition when possible.
3. Define failure/retry behavior before persisting an external operation. For payment-provider callbacks, explicitly consider duplicate delivery and idempotency.
4. Keep secrets server-side, validate signatures/tokens server-side, and return only customer-safe booking data.
5. Add tests for duplicate requests, invalid state transitions, and persistence; use PostgreSQL for locking behavior.

### Recipe F: add an external service or environment setting

1. Add a typed setting in `backend/app/core/config.py`; use an empty/disabled default only if that is a documented supported mode.
2. Add the variable name (never the secret value) to `backend/.env.example`, deployment templates such as `render.yaml`, and the configuration documentation.
3. Encapsulate provider calls in an appropriate `backend/app/services/` module with explicit timeout/error behavior.
4. Decide whether provider failure blocks the user action, can be retried, or is best-effort; report that behavior accurately to the user and logs.
5. Mock the external boundary in tests. Tests should not require real credentials or contact production services.

## 12. Commands for a coding agent

Run commands from the indicated directory:

```powershell
# Backend, from backend\
.\.venv\Scripts\python.exe -m ruff check .
.\.venv\Scripts\python.exe -m pytest -q

# Frontend, from frontend\
npm run typecheck
npm test
npm run test:store
npm run build
```

For a focused iteration, run the smallest test covering the affected behavior, then run typecheck/lint/build checks relevant to the changed layer. If no backend virtual environment exists, follow the setup instructions in the README rather than installing packages globally.

## 13. Suggested context prompt for another agent

Copy this prompt and replace `{{FEATURE_REQUEST}}` with the actual task:

```text
Act as a senior engineer implementing this feature in TravelBuddy:

{{FEATURE_REQUEST}}

Before editing:
1. Read docs/FEATURE_IMPLEMENTATION_GUIDE.md and inspect the relevant current source files, tests, and Git changes.
2. Trace the existing user journey end to end: route/page -> API client -> backend router -> schema/service/model -> persistence -> response -> UI.
3. Treat repository code and tests as authoritative if this guide is stale. Identify the smallest complete set of layers that need changes; do not add unrelated abstractions or dependencies.
4. Preserve existing behavior and data. Ask only if a decision cannot be made safely from established patterns and the task requirements.

Implementation requirements:
- Keep backend Pydantic contracts and frontend TypeScript types aligned.
- Enforce authorization, validation, pricing, availability, and privacy on the server.
- Add a new Alembic migration for schema changes; review upgrade and downgrade behavior.
- Reuse the shared API client, state ownership rules, components, and service patterns.
- Add focused tests for success, failure/validation, authorization, and persistence or user-visible behavior as appropriate.
- Update directly related docs and configuration examples. Never include secret values.
- Do not use production credentials or data for tests; do not commit unless explicitly requested.

Before finishing:
1. Run the narrowest relevant tests, then the required lint/typecheck/build checks for changed layers.
2. Review the final diff for unrelated edits, unsafe defaults, stale cache/state, and migration risks.
3. Report the behavior implemented, important files changed, checks run with results, and any remaining deployment/configuration step.
```

## v1.2 growth features

Visitor identity is persisted in Redux `visitorSlice`; API data stays in `useApi`. Unknown public visitors must enter a valid name and mobile number before dismissing the required prompt; existing saved identities skip it. Successful identification shows a greeting/welcome dialog. `/privacy` explains collection. Admin `/admin/leads` supports search/status/notes/CSV/WhatsApp. `POST /api/leads` upserts by normalized phone; booking marks that lead converted. Purge preview: from backend run `python -m scripts.purge_leads --older-than-days 365 --dry-run`; omit `--dry-run` to delete non-converted leads older than the retention window.

Weekend flags are computed in IST and displayed on cards, date tiles, trek details and Home. Admin `/admin/coupons` manages global/per-trek group codes. `python -m scripts.seed_coupons` idempotently adds DUODUO (2, 5%), TRIOTRIO (3-4, 7%), BULKBULK (5+, 10%). Trek-specific codes override global codes, including disabled overrides. Delete soft-disables the code; existing bookings retain price/discount snapshots. `POST /api/coupons/quote` previews server pricing; order creation recalculates it under coupon locks. `GET /api/treks/{slug}/group-offers` lists offers.

Migration chain: `0001` -> `0002_growth_features` (lead/coupon/webhook tables and snapshot/provider columns) -> `0003_global_coupon_unique` (global code uniqueness). Production `start.sh` upgrades, creates the admin if missing, seeds defaults when `SEED_DEFAULT_COUPONS=true`, then starts Uvicorn. Never downgrade a live database without a backup.

New env vars: `LEAD_RETENTION_DAYS`, `SEED_DEFAULT_COUPONS`, `PAYMENT_PROVIDER`, `YOUPI_BASE_URL`, `YOUPI_MERCHANT_ID`, `YOUPI_API_KEY`, `YOUPI_WEBHOOK_SECRET`, `YOUPI_TIMEOUT_SECONDS`, `YOUPI_CREATE_PATH`, `YOUPI_STATUS_PATH`, `YOUPI_SIGNATURE_HEADER`, `YOUPI_TIMESTAMP_HEADER`, `YOUPI_WEBHOOK_TOLERANCE_SECONDS`, `YOUPI_RECONCILE_INTERVAL_SECONDS`. Defaults and secret placeholders are in `backend/.env.example` and `render.yaml`; no actual secrets were added.

Payment services live in `backend/app/services/payments/`; `api/webhooks.py` adds signed webhook and token-protected status routes. `/api/admin/payments/gateway` reports provider health metadata. Leads/coupons/gateway admin endpoints are in `api/admin_growth.py` behind `require_admin`. [YouPI configuration and rollback](YOUPI_INTEGRATION.md), [release checks](RELEASE_CHECKLIST_v1.2.md), and [file mapping](V1_2_IMPLEMENTATION.md) document the integration. Manual UPI remains the default.
