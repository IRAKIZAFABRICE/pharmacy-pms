# Pharmacy Management System (PMS) — Rwanda

A complete, offline-first **Pharmacy Management System** built for Rwandan pharmacies. It runs as a self-contained Windows desktop application (Electron) that bundles its own PostgreSQL 18.4 database and backend API — no Docker, no external database server, and no internet connection required for day-to-day operation. Data is automatically synchronized across multiple devices when a network is available.

The system covers the full pharmacy workflow: point of sale, inventory and batch/expiry tracking, suppliers and purchase invoices, insurance claims, RRA (Rwanda Revenue Authority) fiscal receipts, RSSB reporting, customer/credit accounts, collaborators, patient monitoring, and a dose calculator.

---

## Table of Contents

- [Key Features](#key-features)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Configuration](#environment-configuration)
  - [Database Setup](#database-setup)
  - [Running the App](#running-the-app)
- [Scripts Reference](#scripts-reference)
- [Modules & Pages](#modules--pages)
- [API Overview](#api-overview)
- [Offline-First Sync](#offline-first-sync)
- [RRA & RSSB Compliance](#rra--rssb-compliance)
- [Building & Releasing](#building--releasing)
- [Docker (Optional Dev)](#docker-optional-dev)
- [Migrating from Docker to Native PostgreSQL](#migrating-from-docker-to-native-postgresql)

---

## Key Features

- **Point of Sale (POS)** with barcode scanning, multi-item carts, discounts, and multiple payment methods (Cash, Mobile Money, Insurance, Card, Other).
- **Inventory & Batch Management** with batch numbers, expiry dates, cost/selling prices, container sizing, and low-stock reorder levels.
- **Multi-user support** with role-based access: `ADMIN`, `OWNER`, `PHARMACIST`, `NURSE`, `ACCOUNTANT`.
- **Insurance module** — insurance companies, coverage rules (per category or product), and claims lifecycle (Draft → Submitted → Under Review → Approved/Rejected → Paid).
- **RRA fiscal receipts** — fiscal invoicing integration with QR codes and submission status tracking (`PENDING`, `SUBMITTED`, `APPROVED`, `REJECTED`, `CANCELLED`).
- **RSSB reporting** for social security compliance.
- **Suppliers & Purchase Invoices** with price-change history tracking per supplier/product.
- **Customers & Credit Accounts** — debit/credit accounts, transaction ledgers, delivery scheduling, and customer types (Regular, Special, Wholesale, Institutional).
- **Collaborators** — doctors, hospitals, clinics, and healthcare institutions directory.
- **Patient Monitoring & Calculator** — BMI, blood pressure, glucose, cholesterol, temperature, humidity records, plus weight-based dose calculations and a floating scientific calculator window.
- **Stock Adjustments & Audit Logs** for full traceability.
- **Notifications** with severity levels and read tracking.
- **Reports & Dashboard** with charts (Recharts).
- **Receipt printing** (80mm thermal-friendly) via Electron print IPC.
- **Auto-updates** (electron-updater, GitHub releases).
- **Offline-first architecture** with automatic background synchronization every 60 seconds.

---

## Architecture

PMS is a monorepo (npm workspaces) with three packages:

```
┌─────────────────────────────────────────────────────────────┐
│                     Electron Desktop Shell                    │
│  • Bundles PostgreSQL 18.4 (native Windows binaries)          │
│  • Starts DB + backend automatically on launch               │
│  • Manages sync service, auto-updater, printing, calculator  │
└───────────────┬─────────────────────────┬───────────────────┘
                │                         │
      ┌─────────▼─────────┐     ┌─────────▼─────────┐
      │   React Frontend   │     │  Express Backend   │
      │  (Vite + TS)       │◄───►│  (REST API :3001)  │
      │  React Query,      │HTTP │  Prisma ORM        │
      │  Zustand, Tailwind │     │  JWT auth          │
      └────────────────────┘     └─────────┬─────────┘
                                          │
                                 ┌────────▼────────┐
                                 │  PostgreSQL 18  │
                                 │  (bundled)      │
                                 └─────────────────┘
```

- The **Electron main process** initializes and launches an embedded PostgreSQL 18.4 server (native Windows binaries), then starts the Express backend as a child process. The UI loads immediately while the database warms up in the background.
- The **frontend** is a React SPA (HashRouter) that talks to the backend over `/api`. Auth tokens are stored in `localStorage` via Zustand persist and attached by an Axios interceptor.
- The **backend** exposes both `/api/...` and `/api/v1/...` route aliases. All routes except auth, seed, and sync are protected by JWT middleware.

---

## Technology Stack

| Layer        | Technologies |
|--------------|--------------|
| Desktop      | Electron 43, electron-builder, electron-updater |
| Frontend     | React 18, TypeScript, Vite 5, TailwindCSS, TanStack React Query, Zustand, React Hook Form + Zod, Recharts, Headless UI, Heroicons, react-hot-toast |
| Backend      | Node.js, Express 4, TypeScript, Prisma 5.22, JWT, bcrypt, helmet, morgan, express-rate-limit |
| Database     | PostgreSQL 18.4 (bundled native Windows binaries) |
| Packaging    | electron-builder (NSIS installer for Windows) |

---

## Project Structure

```
PMS/
├─ docker-compose.yml              # Optional Docker dev stack (Postgres + backend + pgAdmin)
├─ package.json                    # Root workspace + dev/build scripts
├─ .env.example                    # Sample environment variables
├─ MIGRATE-DOCKER-TO-NATIVE.md     # Guide to move from Docker DB to bundled native DB
├─ migrate-docker-to-native.bat    # Automated migration script
├─ postgresql-18.4-2-windows-x64-binaries/   # Bundled native PostgreSQL binaries
├─ packages/
│  ├─ backend/                     # Express API + Prisma
│  │  ├─ prisma/
│  │  │  ├─ schema.prisma          # Full data model (30+ models)
│  │  │  ├─ migrations/            # SQL migrations
│  │  │  └─ seed.ts                # Database seed script
│  │  └─ src/
│  │     ├─ index.ts               # Server entry point
│  │     ├─ controllers/           # Route handlers
│  │     ├─ routes/                # Express routers
│  │     ├─ middleware/            # auth, error, rate limiter
│  │     └─ services/              # sync, notification, rra, rssb, encryption
│  ├─ frontend/                    # React SPA
│  │  └─ src/
│  │     ├─ App.tsx                # Routes
│  │     ├─ pages/                 # Dashboard, POS, Inventory, Sales, etc.
│  │     ├─ components/            # Layout, Sidebar, Header, etc.
│  │     ├─ services/              # API client, printer service
│  │     ├─ store/                 # Zustand auth store
│  │     └─ hooks/                 # useBarcodeScanner
│  └─ electron/                    # Electron main + preload
│     ├─ src/
│     │  ├─ main.ts                # App lifecycle, DB/backend startup, IPC
│     │  ├─ preload.ts
│     │  ├─ pg-manager.ts          # Embedded PostgreSQL control
│     │  ├─ backend-manager.ts     # Backend child process control
│     │  ├─ sync-service.ts        # Background sync loop
│     │  └─ updater.ts             # Auto-updater
│     └─ resources/pgsql/          # Bundled PostgreSQL binaries
```

---

## Getting Started

### Prerequisites

- **Windows 10/11** (the bundled database and packaging target Windows).
- **Node.js 20+** and **npm** (or **yarn**).
- No Docker required for running the packaged app. Docker is only optional for a containerized dev database.

### Installation

```bash
# Clone the repository
git clone https://github.com/IRAKIZAFABRICE/pharmacy-pms.git
cd PMS

# Install all workspace dependencies
npm install
```

### Environment Configuration

Copy the example environment file and adjust values:

```bash
cp .env.example .env
```

Key variables (see `.env.example` for the full list):

| Variable | Description | Default |
|----------|-------------|---------|
| `POSTGRES_USER` | Database user | `pharma_admin` |
| `POSTGRES_PASSWORD` | Database password | `Pharma@2024` |
| `POSTGRES_DB` | Database name | `pharmacy_db` |
| `POSTGRES_PORT` | Database port | `5432` |
| `BACKEND_PORT` | API port | `3001` |
| `DATABASE_URL` | Prisma connection string | `postgresql://pharma_admin:Pharma@2024@localhost:5432/pharmacy_db` |
| `JWT_SECRET` | JWT signing secret | `change-this-to-a-random-secret-key` |
| `CORS_ORIGIN` | Allowed CORS origin | `*` |
| `SYNC_SERVER_URL` | Central sync server URL | `http://localhost:3001` |

> **Security:** Always change `JWT_SECRET`, database passwords, and pgAdmin credentials before any production use.

### Cloud deployment

For Vercel-hosted browser frontend and Render-hosted API/PostgreSQL instructions,
see [docs/cloud-deployment.md](docs/cloud-deployment.md). Review its security
and pricing notes before creating hosted resources or using real pharmacy data.

### Database Setup

With PostgreSQL running (either the bundled binaries, a local install, or the optional Docker container), create the schema and seed initial data:

```bash
cd packages/backend
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
```

### Running the App

**Development mode** (runs frontend, backend, and Electron together with hot reload):

```bash
# from the project root
npm run dev
```

This kills any stale processes, then starts the frontend (Vite), backend (Express), and Electron shell concurrently.

**Production / packaged mode:**

```bash
npm run dist:win
```

This produces a Windows NSIS installer in `packages/electron/release/`. The installed app bundles PostgreSQL 18.4 and starts everything automatically.

---

## Scripts Reference

Root `package.json`:

| Script | Description |
|--------|-------------|
| `npm run dev` | Kill stale processes and run frontend + backend + Electron concurrently |
| `npm run dev:backend` | Backend only (nodemon + ts-node) |
| `npm run dev:frontend` | Frontend only (Vite dev server) |
| `npm run dev:electron` | Electron shell only |
| `npm run build:backend` | Compile backend + generate Prisma client |
| `npm run build:frontend` | Build frontend for production |
| `npm run build:electron` | Compile Electron main/preload |
| `npm run dist:win` | Package the full Windows installer |
| `npm run kill` | Force-kill Pharmacy PMS, postgres, and electron processes |

Backend `packages/backend`:

| Script | Description |
|--------|-------------|
| `npm run dev` | Start backend with nodemon |
| `npm run build` | `tsc` + `prisma generate` |
| `npm start` | Run compiled backend |
| `npm run prisma:migrate` | Create/apply dev migration |
| `npm run prisma:studio` | Open Prisma Studio |
| `npm run prisma:seed` | Seed the database |
| `npm run test:api` | Run API smoke test |

---

## Modules & Pages

| Page / Module | Route | Purpose |
|---------------|-------|---------|
| Login | `/login` | Authenticate users |
| Dashboard | `/` | KPIs, charts, and overview |
| POS | `/pos` | Point of sale terminal |
| Products | `/products` | Product catalog |
| Inventory | `/inventory` | Stock and batch/expiry overview |
| Sales | `/sales` | Sales history and receipts |
| Suppliers | `/suppliers` | Supplier directory |
| Purchases | `/purchases` | Purchase orders and invoices |
| Insurance | `/insurance` | Companies, coverage rules, claims |
| Reports | `/reports` | Business and compliance reports |
| Clients | `/clients` | Customers and credit accounts |
| Collaborators | `/collaborators` | Doctors, clinics, institutions |
| Calculator | `/calculator` | Patient records, dose calculator |
| Settings | `/settings` | App and user configuration |

---

## API Overview

Backend base URL: `http://localhost:3001`. Every route is available under both `/api` and `/api/v1`.

**Public:**
- `GET /health` — health check
- `POST /api/auth/*` — login/register
- `POST /api/sync/register`, `POST /api/sync/push`, `GET /api/sync/pull`, `GET /api/sync/status`

**Protected (JWT required):**
- `/api/users`, `/api/products`, `/api/batches`, `/api/suppliers`
- `/api/sales`, `/api/purchases`, `/api/insurance`
- `/api/reports`, `/api/audit`, `/api/notifications`
- `/api/rra`, `/api/rra-fiscal`, `/api/rssb`
- `/api/supplier-products`, `/api/customers`, `/api/collaborators`, `/api/calculator`

---

## Offline-First Sync

Every syncable model carries sync metadata (`syncVersion`, `deviceId`, `isDeleted`, `lastSyncedAt`) plus a dedicated `SyncMetadata` table. The Electron app runs a background `SyncService` that:

1. **Pushes** local device changes to the central server (`POST /api/sync/push`).
2. **Pulls** remote changes since the last sync timestamp (`GET /api/sync/pull`).
3. Repeats every **60 seconds**, and also on demand via the `sync-now` IPC channel.

This allows a pharmacy to keep working during internet/network outages and reconcile automatically once connectivity returns. Conflict detection is handled server-side via version comparison.

---

## RRA & RSSB Compliance

- **RRA (Rwanda Revenue Authority):** Fiscal invoicing with receipt numbers, QR codes, submission status (`PENDING` → `SUBMITTED` → `APPROVED`/`REJECTED`/`CANCELLED`), and response payloads stored per sale.
- **RSSB (Rwanda Social Security Board):** Reporting endpoints and service for social-security-related submissions.

Both are exposed under `/api/rra`, `/api/rra-fiscal`, and `/api/rssb` (and `/api/v1/...` equivalents).

---

## Building & Releasing

The Electron package (`packages/electron`) is configured with **electron-builder** targeting **NSIS** installers for Windows. It stages the backend, bundles the frontend build and PostgreSQL binaries as extra resources, and publishes to GitHub Releases.

```bash
# Build a local installer (not published)
npm run dist:win

# Publish a release to GitHub
npm run release:github --workspace=pharmacy-pms
```

Auto-updates are handled by `electron-updater` (GitHub provider) with scheduled checks every 6 hours.

---

## Docker (Optional Dev)

For a containerized development database (Postgres + backend + pgAdmin) instead of the bundled native DB:

```bash
docker compose up -d
```

- Postgres: `localhost:5432`
- Backend API: `localhost:3001`
- pgAdmin: `http://localhost:5050` (default `admin@pharmacy.com` / `admin123`)

---

## Migrating from Docker to Native PostgreSQL

If you previously ran the Docker stack and want to move to the bundled native PostgreSQL 18.4 (recommended for end-user installs), follow `MIGRATE-DOCKER-TO-NATIVE.md` or simply run:

```cmd
migrate-docker-to-native.bat
```

The script backs up your Docker database, installs and registers a native `PostgreSQL18` Windows service on port **5433**, and restores your data. Docker (port 5432) and native (port 5433) can coexist during the transition.

---

## License

ISC — see individual package `package.json` files.
