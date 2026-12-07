# YouPI integration

Default: `PAYMENT_PROVIDER=manual`. No gateway is enabled or deployed by this change.

## Verified contract

Research pinned to upstream commit `556bd43ebb60f5508cbd4b8a01bfda2584bce4b5`:
- [README](https://github.com/youpi-pg/YouPI-PG/blob/556bd43ebb60f5508cbd4b8a01bfda2584bce4b5/README.md), architecture, OpenAPI, environment example and developer/merchant guides reviewed.
- [Payment routes](https://github.com/youpi-pg/YouPI-PG/blob/556bd43ebb60f5508cbd4b8a01bfda2584bce4b5/apps/payment-api/src/routes/payments.routes.js) and auth guard are authoritative where OpenAPI is incomplete.
- [Webhook engine](https://github.com/youpi-pg/YouPI-PG/blob/556bd43ebb60f5508cbd4b8a01bfda2584bce4b5/packages/core/src/webhook-engine.js) defines signing and event fields.

Create: POST `/api/v1/payments`, headers `X-Merchant-Id`, `X-Merchant-Key`, `Idempotency-Key` (booking code). JSON: `orderId`, `amount` as INR decimal string, `currency=INR`, `customer.name`, `customer.phoneNumber`. TravelBuddy computes the discounted amount on the server. Response: `paymentId`, `orderId`, `amount`, `currency`, `checkoutUrl`. The adapter checks reference/amount and HTTP(S) checkout URL before returning it. Hosted checkout needs no new JS package.

Status: GET `/api/v1/payments/{paymentId}` with the same merchant headers. SUCCESS/RECONCILED map to success; FAILED/CANCELLED to failure; EXPIRED to expiry. Other statuses remain pending. No browser callback confirms a booking. Upstream may require customer sign-in before activating its UPI session; the visitor lead popup itself has no OTP.

Webhook fields: `deliveryId`, millisecond `timestamp`, `event` (e.g. PAYMENT.SUCCESS), `paymentId`, `orderId`, `amount`, `amountPaise`, `currency`. Verify `X-Gateway-Signature-V2: sha256=<hex>` over `X-Gateway-Timestamp + "." + raw_body` with HMAC-SHA256 and constant-time comparison. The signed body timestamp must match the header and be within 300 seconds. Legacy raw-body V1 signatures are deliberately rejected because they do not bind the replay timestamp. Missing identities, non-INR/fractional or inconsistent amounts cannot confirm. Receipts are unique per provider/event; confirmation and receipt processing commit together. Unknown payments return 503 so early delivery can retry.

Status polling is sequential in the browser every five seconds and throttled on the server to 15 seconds. Network failures do not confirm. A create failure falls back to manual UPI. Manual UTR submission remains accessible during gateway checkout. Admin Confirm/Reject remains available. An expired hold with insufficient seats requires admin review/refund.

## Configuration and rollout

Set backend-only `YOUPI_BASE_URL`, `YOUPI_MERCHANT_ID`, `YOUPI_API_KEY` (merchant key, NOT an admin bearer token), `YOUPI_WEBHOOK_SECRET`. Set `PAYMENT_PROVIDER=youpi` only after the manual checks below. Register the **direct Render URL**: `https://<service>.onrender.com/api/webhooks/youpi`. Use HTTPS and the merchant's actual webhook secret. Never put these secrets in Vite variables.

Defaults: timeout 10 seconds; create/status paths above; signature header `X-Gateway-Signature-V2`; timestamp header `X-Gateway-Timestamp`; tolerance 300 seconds; reconcile interval 15 seconds. All are documented in `backend/.env.example` and `render.yaml`.

The admin dashboard shows the provider, last webhook and the authors' experimental-project warning. Cross-check payment receipts against the bank statement. Rollback: change `PAYMENT_PROVIDER=manual` and restart the backend. Existing pending bookings show manual UPI; retain migrations and payment history.

## Open questions / deployment checks

No live gateway or bank credentials were supplied, so live payment completion is not verified. Before enabling, confirm the deployed gateway matches the pinned contract, emits V2 signed webhooks (including retries), uses the configured merchant secret, and its hosted checkout's customer authentication and observer setup work for your users. Confirm receiving account, public checkout origin, INR 1 payment and webhook delivery on your own instance. Test outage fallback, tampering, duplicate delivery and bank reconciliation. Keep manual mode until these checks pass.
