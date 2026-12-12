# JPay Verify

<p align="center">
  <img src="./public/jpay-logo.png" alt="JPay Verify Logo" width="320" />
</p>

<h1 align="center">JPay Verify</h1>

<p align="center">
  <strong>Verify the Payment. Release with Confidence.</strong>
</p>

<p align="center">
  A QR-based payment orchestration and independent transaction verification platform designed to improve payment trust between students and campus vendors.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-15-black?logo=next.js" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-blue?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/ORM-Prisma-2D3748?logo=prisma" alt="Prisma" />
  <img src="https://img.shields.io/badge/Payments-Open%20Payments-0A7B83" alt="Open Payments" />
</p>

---

## 1. Overview

JPay Verify is a fintech platform designed to make digital payments more reliable and verifiable in campus environments.

In traditional campus payment workflows, vendors may rely on screenshots, SMS notifications, or verbal confirmations to determine whether a student has paid. These methods can be unreliable because a screenshot does not prove that a transaction has successfully settled.

JPay Verify addresses this problem through QR-based checkout, payment orchestration, and independent verification of payment evidence.

The platform is designed around **Jimma University**, connecting students, campus vendors, and administrators through a centralized payment verification workflow.

### Core Principle

> An order must never be marked as PAID solely because a student submits a screenshot, a frontend action occurs, or a webhook notification is received.

The backend must independently verify the corresponding vendor-side Incoming Payment before considering an order successfully paid.

## 2. Project Objectives

- Reduce fraudulent payment confirmations.
- Simplify student-to-vendor payment workflows.
- Enable QR-based payment requests and checkout.
- Support Open Payments-compatible wallet integrations.
- Independently verify payment completion.
- Provide role-specific dashboards and transaction visibility.
- Maintain auditable payment and verification records.
- Establish a foundation for interoperability between supported payment providers.

## 3. Main Features

### Student Portal

- Student registration and authentication.
- Student dashboard.
- View available payment requests and orders.
- QR-based payment checkout.
- Payment authorization workflow.
- View payment history and transaction status.
- Access digital payment receipts.

### Vendor Portal

- Vendor authentication and dashboard.
- Create and manage customer orders.
- Generate QR-based payment requests.
- Monitor incoming payment status.
- View transaction and order information.
- Export available transaction data.

### Admin Portal

- Administrative dashboard.
- Manage and review users and vendors.
- Monitor orders and payment transactions.
- Review payment verification records.
- Access audit information.
- Monitor application and integration status.

### Payment and Verification

- QR-based payment request workflow.
- Open Payments wallet discovery.
- Incoming Payment resource creation.
- Payment quote and authorization orchestration.
- Outgoing Payment submission.
- Independent payment verification.
- Idempotent payment operations.
- Webhook event handling.
- Transaction status management.

### Demo and Simulation

JPay Verify includes a simulation mode for demonstrating payment workflows without requiring an actual financial transaction.

Simulated transactions are separate from real provider transactions and must not be interpreted as actual settlement.

## 4. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 App Router |
| Language | TypeScript |
| Backend | Next.js Route Handlers |
| Database | PostgreSQL |
| ORM | Prisma |
| Payment integration | Open Payments SDK |
| Payment protocol | Interledger Protocol |
| Authorization architecture | GNAP |
| Wallet infrastructure | Rafiki-compatible integration |
| Authentication | JWT-based sessions |
| Password security | bcryptjs |
| Testing | Vitest |
| Package manager | npm |

## 5. System Architecture

JPay Verify uses a Next.js full-stack architecture.

The frontend, backend API routes, authentication, payment orchestration, and verification services are maintained within the same application.

```text
                    JPay Verify
                         |
          +--------------+--------------+
          |              |              |
       Student         Vendor          Admin
       Portal          Portal          Portal
          |              |              |
          +--------------+--------------+
                         |
                  Next.js Application
                         |
              +----------+----------+
              |          |          |
           Auth API   Orders API  Admin API
              |          |          |
              +----------+----------+
                         |
                  Service Layer
                         |
          +--------------+--------------+
          |              |              |
      Order Service  Verification   Webhook
                     Engine         Service
          |              |              |
          +--------------+--------------+
                         |
                 Open Payments Layer
                         |
             +-----------+-----------+
             |                       |
        Simulation Adapter      Real Adapter
             |                       |
        Simulated Flow        Open Payments API
                                     |
                               Rafiki-compatible
                               Wallet Provider
                         |
                    PostgreSQL
```

### Important Architecture Components

- **Authentication and authorization:** Manages user sessions and role-based access.
- **Order service:** Coordinates order creation, payment requests, quotes, and payment submission.
- **Verification engine:** Independently checks payment evidence before an order can be marked paid.
- **Webhook service:** Receives and processes payment-related event notifications.
- **Open Payments adapters:** Separate simulation functionality from real Open Payments integration.
- **Prisma:** Manages database access and schema migrations.

## 6. Payment Workflow

The intended Open Payments workflow follows these steps:

1. **Vendor creates an order:** The backend creates an order and prepares its payment request.
2. **QR checkout:** The student scans the QR code and views the vendor and payment details.
3. **Wallet discovery:** The application discovers the student's wallet where supported.
4. **Quote creation:** The backend requests a payment quote.
5. **Authorization:** The student authorizes the payment through the wallet provider's authorization process.
6. **Payment submission:** The backend coordinates the outgoing payment.
7. **Independent verification:** The verification engine retrieves and checks the vendor-side Incoming Payment.
8. **Order completion:** The order is marked paid only after successful verification.

A webhook is a notification mechanism, not proof of payment by itself.

## 7. Payment Integration

JPay Verify is designed around the Open Payments ecosystem.

| Technology | Purpose |
|---|---|
| Open Payments | Standardized wallet and payment APIs |
| Interledger Protocol | Payment interoperability protocol |
| Rafiki | Open Payments-compatible wallet infrastructure |
| GNAP | Grant-based authorization architecture |

### Payment Modes

**Simulation Mode**

- Uses the simulation adapter.
- Supports demonstration of payment scenarios.
- Does not perform actual financial settlement.
- Useful for local development and testing.

**Real Test Integration Mode**

- Uses the Open Payments SDK adapter.
- Connects to configured Open Payments-compatible infrastructure.
- Requires valid wallet configuration, credentials, and provider availability.
- Requires end-to-end integration testing before being considered operational.

**Important:** The real adapter is present in the codebase, but a successful live provider integration has not been established as verified production functionality. Support for a protocol does not automatically mean that every wallet provider can transact with every other provider.

## 8. Database and Data Integrity

JPay Verify uses PostgreSQL with Prisma ORM.

The database manages application records such as:

- Users and roles.
- Students and vendors.
- Wallet information.
- Orders and payment requests.
- Incoming and outgoing payment records.
- Quotes and authorization sessions.
- Payment verification attempts and logs.
- Webhook events.
- Audit records.
- Idempotency records.
- System configuration.

### Financial Data Handling

The application uses integer-based monetary calculations with BigInt minor units and asset information rather than relying on floating-point arithmetic for financial calculations.

Payment state transitions and transaction ownership must be enforced on the backend.

## 9. Security Considerations

Security is a central requirement because JPay Verify handles payment-related information and authorization workflows.

Important security requirements include:

- Server-side authentication and authorization.
- Role-based access control.
- Secure password hashing.
- Protected API routes.
- CSRF and origin validation where applicable.
- Payment operation idempotency.
- Webhook signature verification.
- Audit logging.
- Protection of wallet authorization credentials.
- Validation of external wallet addresses and callback URLs.
- Prevention of unauthorized payment state transitions.

**Production readiness:** The current implementation still requires security hardening and verification. In particular, sensitive authorization tokens, wallet ownership checks, server-side access controls, and external URL validation must be reviewed before deployment with real financial accounts.

Never commit `.env` files, private keys, API credentials, database passwords, or webhook secrets to GitHub.

## 10. Project Structure

The main application areas are organized as follows:

```text
JPay_Verify/
│
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
│
├── public/
│   ├── jpay-logo.png
│   └── jpay-mark.png
│
├── src/
│   ├── app/
│   │   ├── api/
│   │   ├── login/
│   │   ├── register/
│   │   ├── student/
│   │   ├── vendor/
│   │   ├── admin/
│   │   ├── demo/
│   │   ├── pay/
│   │   ├── wallet-consent/
│   │   └── page.tsx
│   │
│   ├── components/
│   │   └── ui/
│   │
│   ├── lib/
│   │   ├── auth.ts
│   │   ├── money.ts
│   │   ├── status-machine.ts
│   │   ├── idempotency.ts
│   │   ├── rate-limit.ts
│   │   └── audit.ts
│   │
│   └── services/
│       ├── order-service.ts
│       ├── verification-engine.ts
│       ├── webhook-service.ts
│       └── open-payments/
│           ├── real-adapter.ts
│           ├── simulation-adapter.ts
│           ├── provider.ts
│           └── payment-pointer.ts
│
├── tests/
│   ├── unit/
│   └── integration/
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

*This is a high-level structure; individual files and directories may change as development continues.*

## 11. Getting Started

### Prerequisites

Install the following:

- Node.js 20 or later.
- npm.
- PostgreSQL.
- Git.
- VS Code (recommended).

Docker Desktop is optional if you prefer to run PostgreSQL using containers.

### Clone the Repository

```bash
git clone https://github.com/Joheaven7/JPay_Verify.git
cd JPay_Verify
```

### Install Dependencies

```bash
npm install
```

### Configure Environment Variables

Create a local environment file:

```bash
cp .env.example .env
```

On Windows PowerShell, you can use:

```powershell
Copy-Item .env.example .env
```

Configure the database connection and required application secrets in `.env`.

Never share or commit the contents of this file.

### Configure PostgreSQL

Make sure your PostgreSQL server is running and that the database specified in `DATABASE_URL` exists.

### Generate Prisma Client

```bash
npx prisma generate
```

### Apply Database Migrations

For an existing database with committed migrations:

```bash
npx prisma migrate deploy
```

For local schema development:

```bash
npx prisma migrate dev
```

### Seed Demo Data

If the project seed script is configured:

```bash
npm run db:seed
```

### Start the Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Use the port configured for your local development environment if it differs.

## 12. Available Scripts

The following are the documented project scripts. Check `package.json` for the authoritative list and exact commands.

| Command | Purpose |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Build production application |
| `npm run start` | Start production server |
| `npm run typecheck` | Run TypeScript checks |
| `npm run db:migrate` | Run development database migrations |
| `npm run db:seed` | Seed demo data |
| `npm test` | Run automated tests |

Do not run database reset commands against a database containing data you need to preserve.

## 13. Current Development Status

JPay Verify has an existing application foundation with student, vendor, and administrator portals, QR-based order workflows, payment orchestration services, a simulation adapter, a real Open Payments adapter, and a payment verification engine.

The project is under active development.

Areas requiring further implementation, hardening, or validation include:

- Complete role-based permission enforcement across all API routes.
- Secure handling and storage of provider authorization credentials.
- Complete wallet ownership and authorization checks.
- Reliable webhook validation, retries, and event reconciliation.
- End-to-end testing against a reachable Open Payments provider.
- Production-grade rate limiting and background processing.
- Additional provider integrations and interoperability validation.
- Production deployment and operational monitoring.

A feature being present in the codebase does not necessarily mean it has passed production or live-provider testing.

## 14. Future Development

Planned improvements include:

- Refined role-specific dashboard experiences.
- Permission-aware navigation and administration.
- Improved guest checkout experience.
- Expanded wallet provider integrations.
- Payment reconciliation and recovery workflows.
- Transaction notifications.
- Advanced reporting and analytics.
- Stronger security controls and automated testing.
- Production deployment and monitoring.

## 15. Contribution Guidelines

Contributions are welcome.

Before submitting changes:

1. Understand the existing architecture.
2. Preserve existing working features and database migrations.
3. Avoid duplicating payment orchestration or verification logic.
4. Use BigInt minor-unit helpers for monetary calculations.
5. Enforce permissions on the server, not only in the UI.
6. Never bypass the independent payment verification process.
7. Never commit secrets or private credentials.
8. Add or update tests for relevant changes.
9. Run type checking, tests, and production builds where applicable.

## 16. Documentation

See the project documentation for additional technical details:

- [Architecture](./ARCHITECTURE.md)
- [API Documentation](./API_DOCUMENTATION.md)
- [Integration Status](./INTEGRATION_STATUS.md)
- [Demo Guide](./DEMO_GUIDE.md)
- [Deployment Guide](./DEPLOYMENT.md)

## 17. Project Information

**Project:** JPay Verify  
**Repository:** [github.com/Joheaven7/JPay_Verify](https://github.com/Joheaven7/JPay_Verify)  
**Primary Use Case:** Campus digital payment verification  
**Initial Target Environment:** Jimma University, Ethiopia  
**Architecture:** Next.js full-stack application with Open Payments integration  
**Status:** Active Development

---

<p align="center">
  <strong>JPay Verify — Verify the Payment. Release with Confidence.</strong>
</p>
