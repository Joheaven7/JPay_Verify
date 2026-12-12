# API Documentation — JimmaPay Verify

Base URL (local): `http://localhost:3000/api`

## Authentication & Security

- **Session Cookie**: `jimmapay_session` (`HttpOnly`, `SameSite=Lax`, `Secure` in production), signed HS256 JWT (`jose`).
- **Bearer Token**: Also accepted via `Authorization: Bearer <token>` for automated/API clients.
- **CSRF Protection**: State-changing requests (`POST`, `PATCH`, `DELETE`) verify `Origin` matches `Host`.
- **Rate Limiting**: Sliding-window per-IP / per-user limits returning `429 Too Many Requests` with `Retry-After`.
- **Idempotency**: `POST /api/orders` and `POST /api/orders/[id]/submit` support `Idempotency-Key` headers backed by SHA-256 request-hash comparison (`409 Conflict` if reused with a different payload).

---

## Endpoints

### 1. Authentication
- `POST /api/auth/register` — Register `STUDENT` or `VENDOR`
  - Body: `{ email, password, fullName, role, studentIdNumber?, department?, businessName?, campusLocation?, walletPointer? }`
  - `201 Created`: `{ user }`
- `POST /api/auth/login` — Authenticate user
  - Body: `{ email, password }`
  - `200 OK`: `{ user }` + sets `jimmapay_session` cookie
- `POST /api/auth/logout` — Clear session cookie
- `GET /api/auth/me` — Return currently authenticated user (or `{ user: null }`)

### 2. Health & Wallets
- `GET /api/health` — Database & Open Payments adapter health (`activePaymentMode`, `database`, `adapters`)
- `GET /api/wallets/discover` — List registered `WalletAddress` rows
- `POST /api/wallets/discover` — Discover & store a Payment Pointer (`$host/path` or `https://...`)
  - Body: `{ paymentPointer, mode? }`

### 3. Vendor Portal
- `GET /api/vendor/dashboard` *(VENDOR, ADMIN)* — Vendor profile, products, orders, and DB-calculated metrics
- `POST /api/vendor/wallet` *(VENDOR, ADMIN)* — Bind Open Payments wallet pointer to vendor
- `POST /api/vendor/products` *(VENDOR, ADMIN)* — Create quick-fill campus product item

### 4. Orders & Checkout Lifecycle
- `GET /api/orders` *(Authenticated)* — Role-scoped order list (supports `?status=...`)
- `POST /api/orders` *(VENDOR, ADMIN)* — Create order, vendor IncomingPayment, and QR code
  - Headers: optional `Idempotency-Key`
  - Body: `{ vendorId?, title, description?, amountDecimal, displayCurrency?, expiryMinutes?, paymentMode? }`
  - `201 Created`: `{ order, paymentRequest, incomingRecord, qrDataUrl }`
- `GET /api/orders/[id]` *(Authenticated, ownership checked)* — Full order, incoming payment, quote, outgoing payment, verification attempts, and logs
- `PATCH /api/orders/[id]` *(Security Guard)* — **Always returns `403 Forbidden`** and logs `UNAUTHORIZED_STATUS_MODIFICATION_BLOCKED`. Orders can never be directly marked `PAID`.
- `POST /api/orders/[id]/verify` *(Authenticated owner/admin or valid payment-request capability)* — Runs the independent `verifyOrderPayment()` engine
- `GET /api/payment-requests/[token]` *(Public QR lookup)* — Increments `scanCount`, auto-expires overdue orders, returns verified vendor & order metadata
- `POST /api/orders/[id]/quote` *(Valid payment-request capability; connected student wallet or guest pointer)* — Creates an Open Payments Quote
- `POST /api/orders/[id]/authorize` *(Valid payment-request capability)* — Initiates GNAP interactive authorization session (`redirectUri`)
- `POST /api/orders/[id]/submit` *(Valid payment-request capability)* — Finalizes the GNAP grant, creates OutgoingPayment, and runs independent verification
- `GET /api/payments/gnap/callback` — Validates the nonce-bound wallet callback and returns to `/pay/[token]`
- `GET /api/receipt/[reference]` — Returns a minimal paid receipt by payment-request token, or by order ID to an authenticated owner/vendor/admin

Guest checkout is public at `/pay/[token]`; each quote, authorization, submission, and verification request must include `paymentRequestToken`. The token is checked against the requested order and expiry. A JPay account is optional, and payment success still depends on independent verification of the vendor's incoming payment. The token remains the receipt capability after payment.

### 5. Webhooks
- `POST /api/webhooks/rafiki` — Receives Rafiki webhook events (`incoming_payment.completed`, `outgoing_payment.completed`)
  - Validates `X-Rafiki-Webhook-Signature: t=<ts>, v1=<hmac>` using raw request body + timing-safe comparison
  - Persists `WebhookEvent` idempotently by `externalEventId`
  - Triggers independent Verification Engine (never marks `PAID` blindly)

### 6. Admin & Demo Center
- `GET /api/admin/dashboard` *(ADMIN)* — Users, vendors, filtered orders (`?q=&status=`), suspicious activity, verification logs, audit trail, webhook events, and health
- `GET /api/admin/providers` *(admin:providers:manage)* — Provider capability registry; registry status describes code paths, not confirmed live settlement
- `POST /api/admin/vendors/[id]/approve` *(ADMIN)* — Set vendor status (`APPROVED` | `SUSPENDED` | `PENDING`)
- `PATCH /api/admin/config` *(ADMIN)* — Update `activePaymentMode`, `etbToUsdRateMilli`, `defaultExpiryMins`
- `POST /api/demo/run-scenario` — Executes any of the 10 required judge scenarios end-to-end in `SIMULATION` mode

---

## Standard Error Format
```json
{
  "error": "Human-readable explanation",
  "details": {}
}
```
Status codes: `400` validation error, `401` unauthenticated / invalid webhook signature, `403` RBAC or CSRF or unauthorized status modification, `404` resource not found, `409` idempotency payload conflict, `429` rate limit exceeded.
