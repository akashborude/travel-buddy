# Release checklist — v1.2 (leads, weekend badge, coupons, payment providers)

## Before merging
- [ ] `ruff check .`, `alembic check`, `pytest -q` on PostgreSQL (CI) all green
- [ ] `npm run typecheck`, `npm test`, `npm run test:store`, `npm run build` green
- [ ] Migration `0002_growth_features` + `0003_global_coupon_unique` `down_revision` = previous head; upgrade/downgrade/upgrade tested locally on a copy of data

## Deploy (Render + Cloudflare Pages)
- [ ] Render env: `PAYMENT_PROVIDER=manual`, `SEED_DEFAULT_COUPONS=true` (YouPI vars empty for now)
- [ ] Deploy → `start.sh` runs migrations and seeds DUODUO / TRIOTRIO / BULKBULK
- [ ] `/api/health` OK; Admin → Coupons shows the 3 codes; Admin → Leads loads

## Smoke test in production
- [ ] Private window → lead popup after ~1.5 s → submit → welcome modal → "Hi {name}" in navbar → reload keeps greeting
- [ ] The prompt has no close, Escape, backdrop or skip path; invalid name/phone leaves it open. Never appears on /admin, /checkout, /booking/*
- [ ] Lead appears in Admin → Leads; WhatsApp button opens chat; CSV export works
- [ ] A batch on the coming Saturday shows "Hurry up!! Limited seats remaining" (card, date tile, trek page, Home section)
- [ ] ₹1 test batch, 2 people → TRIOTRIO rejected with explanation → DUODUO applied → QR amount = discounted total → confirm in admin → email shows discount
- [ ] Booking with the lead's phone marks the lead "converted"

## Enabling YouPI (later, only after docs/YOUPI_INTEGRATION.md is complete)
- [ ] Run YouPI-PG on an always-on host; set `YOUPI_*` on Render; register webhook `https://<render-service>.onrender.com/api/webhooks/youpi`
- [ ] Set `PAYMENT_PROVIDER=youpi`; Admin dashboard shows provider "youpi" + warning
- [ ] ₹1 booking completes via webhook; tampered webhook → 401; stopping YouPI → manual QR fallback
- [ ] Cross-check every YouPI-confirmed booking against the bank statement for the first weeks
- [ ] **Rollback:** set `PAYMENT_PROVIDER=manual` and restart the backend (no code change needed)

## Privacy / data
- [ ] /privacy page live and linked from the lead popup and footer
- [ ] Schedule `python -m scripts.purge_leads --older-than-days 365` monthly (or run manually)

## Additional manual checks
- [ ] Test at 390px in light/dark mode: modal keyboard focus, sidebar, map and coupon form.
- [ ] Edit trek coordinates with click/drag/search, save, then open public map and verify the changed pin.
- [ ] Repeated payment page visits do not create rapid GET loops; pending gateway polls are spaced and non-overlapping.
- [ ] Coupon edit/disable refreshes offers; historical orders retain their original discount.
- [ ] Real YouPI hosted checkout authentication, receiving-account observers, V2 signatures/retries and INR 1 payment verified before enabling.
