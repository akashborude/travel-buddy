# v1.2 implementation record

Implemented in the current working tree without commits, as requested. Existing Redux, cache-refresh, Leaflet picker and coordinate fixes were preserved. No push or deployment performed. No new v1.2 application dependencies.

## Changes by phase

1. Leads: growth models/schema and migration, lead services/public and protected admin routes, retention script; visitor Redux slice registered in the existing store, attribution, portal modal, lead/welcome/greeting components, Privacy and Admin Leads routes. Checkout prefill, public layout/footer, admin navigation/dashboard and booking conversion were merged into existing files.
2. Weekend: IST helper, serializers and shared types; HurryBadge in trek cards, date tiles and details; Home weekend section and welcome recommendations.
3. Coupons: shared pricing, offer API, protected CRUD/defaults, seed script; order/item snapshot fields, totals in checkout/ticket/admin/email/CSV/WhatsApp, GroupOffers/CouponField/admin editor. Specific disabled codes override global offers; soft-delete retains identity. Migration 0003 enforces uniqueness for global codes; order creation locks coupons for usage limits.
4. Payments/production: provider protocol, researched YouPI adapter, shared confirmation, gateway orchestration, signed webhook/status endpoints, sequential checkout polling and manual recovery. Dashboard provider warning and order provider details; backend env example, Render configuration, startup coupon seed, CI frontend tests and deployment/release documentation.

## Migration head

`0001` -> `0002_growth_features` -> **`0003_global_coupon_unique`**. The second migration adds a partial unique index for global coupon codes; it does not change applied migration 0002.

## Kit file mapping

| Kit path | Destination | Treatment |
|---|---|---|
| `backend/alembic/versions/0002_growth_features.py` | `backend/alembic/versions/0002_growth_features.py` | Copied as new file |
| `backend/app/api/admin_growth.py` | `backend/app/api/admin_growth.py` | Added and adapted to repository/verified contract |
| `backend/app/api/coupons.py` | `backend/app/api/coupons.py` | Copied as new file |
| `backend/app/api/leads.py` | `backend/app/api/leads.py` | Copied as new file |
| `backend/app/api/webhooks.py` | `backend/app/api/webhooks.py` | Added and adapted to repository/verified contract |
| `backend/app/core/growth_settings.py` | `backend/app/core/growth_settings.py` | Added and adapted to repository/verified contract |
| `backend/app/core/weekend.py` | `backend/app/core/weekend.py` | Copied as new file |
| `backend/app/models/growth.py` | `backend/app/models/growth.py` | Added and adapted to repository/verified contract |
| `backend/app/schemas/growth.py` | `backend/app/schemas/growth.py` | Copied as new file |
| `backend/app/services/coupons.py` | `backend/app/services/coupons.py` | Added and adapted to repository/verified contract |
| `backend/app/services/leads.py` | `backend/app/services/leads.py` | Copied as new file |
| `backend/app/services/payments/__init__.py` | `backend/app/services/payments/__init__.py` | Copied as new file |
| `backend/app/services/payments/base.py` | `backend/app/services/payments/base.py` | Copied as new file |
| `backend/app/services/payments/confirm.py` | `backend/app/services/payments/confirm.py` | Added and adapted to repository/verified contract |
| `backend/app/services/payments/gateway.py` | `backend/app/services/payments/gateway.py` | Added and adapted to repository/verified contract |
| `backend/app/services/payments/registry.py` | `backend/app/services/payments/registry.py` | Copied as new file |
| `backend/app/services/payments/youpi.py` | `backend/app/services/payments/youpi.py` | Added and adapted to repository/verified contract |
| `backend/app/services/pricing.py` | `backend/app/services/pricing.py` | Added and adapted to repository/verified contract |
| `backend/scripts/purge_leads.py` | `backend/scripts/purge_leads.py` | Copied as new file |
| `backend/scripts/seed_coupons.py` | `backend/scripts/seed_coupons.py` | Copied as new file |
| `backend/tests/growth_helpers.py` | `backend/tests/growth_helpers.py` | Copied as new file |
| `backend/tests/test_coupons.py` | `backend/tests/test_coupons.py` | Added and adapted to repository/verified contract |
| `backend/tests/test_leads.py` | `backend/tests/test_leads.py` | Copied as new file |
| `backend/tests/test_payments.py` | `backend/tests/test_payments.py` | Added and adapted to repository/verified contract |
| `backend/tests/test_weekend.py` | `backend/tests/test_weekend.py` | Copied as new file |
| `frontend/src/components/booking/CouponField.tsx` | `frontend/src/components/booking/CouponField.tsx` | Added and adapted to repository/verified contract |
| `frontend/src/components/booking/GatewayCheckout.tsx` | `frontend/src/components/booking/GatewayCheckout.tsx` | Added and adapted to repository/verified contract |
| `frontend/src/components/booking/OrderTotals.tsx` | `frontend/src/components/booking/OrderTotals.tsx` | Copied as new file |
| `frontend/src/components/trek/GroupOffers.tsx` | `frontend/src/components/trek/GroupOffers.tsx` | Copied as new file |
| `frontend/src/components/trek/HurryBadge.tsx` | `frontend/src/components/trek/HurryBadge.tsx` | Copied as new file |
| `frontend/src/components/ui/Modal.tsx` | `frontend/src/components/ui/Modal.tsx` | Added and adapted to repository/verified contract |
| `frontend/src/components/visitor/LeadModal.tsx` | `frontend/src/components/visitor/LeadModal.tsx` | Copied as new file |
| `frontend/src/components/visitor/VisitorGate.tsx` | `frontend/src/components/visitor/VisitorGate.tsx` | Added and adapted to repository/verified contract |
| `frontend/src/components/visitor/VisitorGreeting.tsx` | `frontend/src/components/visitor/VisitorGreeting.tsx` | Copied as new file |
| `frontend/src/components/visitor/WelcomeModal.tsx` | `frontend/src/components/visitor/WelcomeModal.tsx` | Copied as new file |
| `frontend/src/lib/types.growth.ts` | `frontend/src/lib/types.ts` | Merged into existing interfaces |
| `frontend/src/lib/utm.ts` | `frontend/src/lib/utm.ts` | Copied as new file |
| `frontend/src/pages/admin/Coupons.tsx` | `frontend/src/pages/admin/Coupons.tsx` | Added and adapted to repository/verified contract |
| `frontend/src/pages/admin/Leads.tsx` | `frontend/src/pages/admin/Leads.tsx` | Copied as new file |
| `frontend/src/pages/Privacy.tsx` | `frontend/src/pages/Privacy.tsx` | Copied as new file |
| `frontend/src/store/visitorSlice.ts` | `frontend/src/store/visitorSlice.ts` | Copied as new file |
| `frontend/tests/coupon-field.test.tsx` | `frontend/tests/coupon-field.test.tsx` | Added and adapted to repository/verified contract |
| `frontend/tests/growth-helpers.test.ts` | `frontend/tests/growth-helpers.test.ts` | Copied as new file |
| `frontend/tests/hurry-badge.test.tsx` | `frontend/tests/hurry-badge.test.tsx` | Added and adapted to repository/verified contract |
| `frontend/tests/lead-modal.test.tsx` | `frontend/tests/lead-modal.test.tsx` | Added and adapted to repository/verified contract |
| `frontend/tests/visitor-slice.test.ts` | `frontend/tests/visitor-slice.test.ts` | Copied as new file |
| `docs/RELEASE_CHECKLIST_v1.2.md` | `docs/RELEASE_CHECKLIST_v1.2.md` | Filled or adapted reference document |
| `docs/YOUPI_INTEGRATION.md` | `docs/YOUPI_INTEGRATION.md` | Filled or adapted reference document |

`README.md`, `MANIFEST.md`, `PATCHES.md`, and `CODEX_PROMPT.md` inside the kit remain reference documents. The unlisted `frontend/2 (1).md` is not application code and was not copied. Existing files described in PATCHES were edited in place, not overwritten.

## Run locally

From `backend`: `python -m alembic upgrade head`, `python -m scripts.seed_coupons`. For already seeded trek locations: `python -m scripts.fix_coordinates` (idempotent). PowerShell shortcut from the root: `./scripts/dev.ps1 fix-coords`; Make: `make fix-coords`. Fresh `python -m scripts.seed` includes the corrected ten coordinates.

See [environment and deployment](IMPLEMENTATION_AND_DEPLOYMENT.md), [verified YouPI contract/open questions](YOUPI_INTEGRATION.md), and [manual release checklist](RELEASE_CHECKLIST_v1.2.md).

## Validation

Validation results are recorded below after the final checks. Live bank payments, hosted gateway setup and production deployment require the manual release checks; automated tests mock YouPI.

Final checks: backend ruff passed; full PostgreSQL suite 98 passed, then the expanded payment/coupon regression set 41 passed (including three additional tests). SQLite suite 96 passed with the two PostgreSQL-only tests skipped. PostgreSQL upgrade/check/downgrade/re-upgrade passed with no model drift. Fresh seed created ten treks; coordinate repair twice reported ten unchanged. Local SQLite database was backed up, upgraded to head, checked for drift and seeded with three default coupons; its ten coordinates were already correct. Frontend typecheck passed, Vitest 31 passed, store tests 3 passed, production build passed (existing >500 kB chunk warning).

Local SQLite backup before upgrade: `%TEMP%/travelbuddy-before-v12-20261027-212728.db`. Tests used an isolated temporary PostgreSQL 16 instance, not a live database. UI release checks and real YouPI/bank payment are not claimed as tested.
