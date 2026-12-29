# MerchantPay

MerchantPay is a lightweight payment management proof of concept for a small home-based bakery merchant in Singapore.

The finished application is intended to support:

1. Payment link generation for customers
2. PayNow collection, starting with a simulated DBS MAX integration
3. Payment reconciliation against bank transaction records
4. WhatsApp payment notifications through the existing Infinity Connect CRM

The payment provider must stay replaceable so DBS MAX, DBS RAPID, manual PayNow, or another provider can be swapped later without rewriting core business logic.

## Current milestone: M0

M0 establishes the application foundation only:

- Next.js App Router with TypeScript strict mode
- MongoDB connection helper using Mongoose
- Environment validation with Zod
- `GET /api/health`
- A minimal landing page

M0 does **not** include payment processing, PayNow, DBS integrations, reconciliation, or WhatsApp notifications.

## Architecture direction

MerchantPay is a modular monolith. REST APIs are implemented with Next.js Route Handlers.

```text
src/
  app/                  # Next.js routes, layouts, and Route Handlers
  modules/<domain>/     # Domain controllers, services, and later repositories/models
  lib/                  # Shared infrastructure such as env and database access
```

Request flow:

1. A Route Handler receives the HTTP request and stays thin.
2. A module controller validates input and shapes the HTTP response.
3. A module service owns the use-case logic.
4. Repositories and Mongoose models will be added with later business domains.

Database connection logic lives in `src/lib/db/`. Domain code lives in `src/modules/<domain>/`.

Later milestones will introduce domains such as payments, reconciliation, and notifications. Payment-provider adapters will sit behind a replaceable boundary so the core payment flow does not depend on a specific bank API.

This project does not use microservices, Redis, queues, or background workers.

## Prerequisites

- Node.js 20.9 or later
- pnpm 12
- MongoDB, for a connected health check. The app and `/api/health` still start if MongoDB is unavailable.

## Setup

```bash
pnpm install
copy .env.example .env.local
```

On macOS or Linux, use `cp .env.example .env.local` instead of `copy`.

Update `.env.local` if your MongoDB URI or app URL differs from the example. Never commit `.env.local` or any file that contains secrets.

## Local execution

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) for the landing page and [http://localhost:3000/api/health](http://localhost:3000/api/health) for the health endpoint.

`GET /api/health` returns application status and database connectivity. If MongoDB is down, the endpoint still responds and reports `"database": "disconnected"`.

## Scripts

| Command             | Purpose                                |
| ------------------- | -------------------------------------- |
| `pnpm dev`          | Start the development server           |
| `pnpm build`        | Create a production build              |
| `pnpm start`        | Run the production server              |
| `pnpm lint`         | Run ESLint                             |
| `pnpm typecheck`    | Run the TypeScript checker             |
| `pnpm format`       | Format files with Prettier             |
| `pnpm format:check` | Check formatting without writing files |

## Environment variables

| Variable       | Purpose                    |
| -------------- | -------------------------- |
| `NODE_ENV`     | Runtime environment        |
| `MONGODB_URI`  | MongoDB connection string  |
| `APP_BASE_URL` | Public base URL of the app |

See `.env.example` for local defaults.

## Git workflow

- `main` holds the bootstrap baseline
- `dev` is the branch for ongoing feature work
