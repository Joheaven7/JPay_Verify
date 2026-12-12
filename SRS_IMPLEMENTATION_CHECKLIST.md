# Dashboard SRS implementation checklist

Scope review for the Student, Vendor, and Admin dashboard SRS plus Reports & Analytics section. This checklist distinguishes shipped route coverage from features the current database/services can support.

## Shared architecture and navigation

- [x] Separate App Router URLs for the role dashboard sections.
- [x] Shared `SidebarShell` with role-based navigation, responsive drawer, active route styling, account identity, theme/language controls, and logout.
- [x] Breadcrumbs and page headings on authenticated pages.
- [x] Role-guarded dashboard layouts and existing signed session middleware.
- [x] Reuse the existing UI cards, buttons, status badges, skeletons, empty states, dialogs, and toasts.
- [ ] Collapsible desktop sidebar and notification center; there is no current notification service.

## Student

- [x] Overview, payment initiation, transaction history, receipts, wallet selection, profile, and Reports & Analytics routes.
- [x] Discover Vendors list and vendor details, backed only by approved vendors and active product records.
- [x] Vendor catalog amounts display their stored asset and scale; checkout is initiated by scanning a vendor-created JPay Verify QR/payment link.
- [x] Student-owned order scope in the dashboard and report endpoints; open requests now also use the signed-in student's ID.
- [ ] Dedicated payment detail route with a purpose-built safe response; current payment history and existing receipt routes remain the supported detail paths.
- [ ] Student password-change controls; no password-change service exists.

## Vendor

- [x] Overview, order creation, QR, incoming payment monitoring, transactions, profile, wallet settings, and Reports & Analytics routes.
- [x] Vendor-owned dashboard/report data and existing independent verification/payment workflow.
- [ ] Dedicated order-detail page and report filters for individual students; order inspection continues through existing order workflow UI.
- [ ] Refund initiation, settlement confirmation, customer account management, and product administration. The repository has no corresponding business workflow/API.

## Admin

- [x] Overview, users, vendors, order/payment monitoring, verification, audit, provider configuration, settings, and Reports & Analytics routes.
- [x] Existing vendor approval/suspension controls, payment-mode controls, verification evidence, webhook metadata, and audit records are retained.
- [ ] Standalone student management, standalone transaction ledger, and standalone webhook management pages. Related records currently appear in existing user, payment, audit, and report views.
- [ ] User activation/deactivation, role changes, and last-login reporting; there is no admin mutation endpoint or last-login field.

## Reporting and data integrity

- [x] Role-authorized `/api/reports` query with date range (up to 90 days), status, asset, provider, and admin vendor/student ID filters.
- [x] Charts and summary counts are based on database records. Verified-receipt totals use completed incoming payments consumed by paid orders and are grouped by asset/scale.
- [x] Safe report projection omits authorization sessions, continuation tokens, grants, signatures, and raw provider payloads.
- [x] Loading, retry/error, empty, refresh, print, CSV export, search, and pagination states for the report view.
- [ ] Report exports contain the latest 100 server-returned matching records; full historical export pagination is not implemented.
- [ ] User growth is available by role and date, but the current schema does not track last login or account status history.

## Security and verification

- [x] Existing authentication and API role checks remain authoritative; UI route guards are an additional boundary.
- [x] Student/vendor report scopes derive identity from the authenticated session, not request-supplied owner IDs.
- [x] Student vendor discovery returns approved public business/product data only; wallet credentials and provider secrets are excluded.
- [x] Payment status continues to come from the existing independent verification workflow; no UI path marks an order paid.
- [ ] Full role/ownership and provider workflow integration coverage requires an available PostgreSQL test database.

## Validation

- [ ] TypeScript check.
- [ ] Unit tests.
- [ ] Lint.
- [ ] Production build.
- [ ] Database-backed integration tests and browser/device responsive checks.
