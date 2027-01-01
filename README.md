# LPF IntelliLearn (`SE-Project-23`)

Centralized Learning and Academic Management Platform built as a TypeScript npm-workspaces monorepo.

## Architecture & Workspace Layout

```text
lpf-intellilearn-monorepo/
├── apps/
│   ├── api/                 # Express + TypeScript Modular Monolith (@lpf/api)
│   │   └── src/
│   │       ├── core/        # AppError hierarchy, BaseController, request context helpers
│   │       ├── db/          # PostgreSQL pool, withTransaction(), schema.sql, migrations, seeds
│   │       ├── lib/         # ScopedTtlCache, generateId(), teacher suitability helpers
│   │       ├── middleware/  # requireAuth, requireRole, rateLimit, validateRequest, errorHandler
│   │       ├── modules/     # 14 vertical domain modules (routes, schema, controller, service, repository)
│   │       ├── services/    # StorageService, Gemini AI adapter, PDF reports, mail
│   │       └── __tests__/   # Node test runner unit, security & integration tests
│   └── web/                 # Next.js 15 App Router + React 19 + Tailwind CSS (@lpf/web)
│       └── app/             # Role portals: (admin), (teacher), (student), (parent), (auth)
├── docs/                    # Formal system specification, workflow diagrams & OpenAPI 3.1 contract
└── packages/
    └── shared/              # Shared TypeScript contracts, constants & diagnostic tier logic (@lpf/shared)
```

## Specification & Architecture Documentation

- [USER_STORIES.md](USER_STORIES.md) — Complete functional user stories (`US-001`–`US-108`)
- [docs/SYSTEM_SPECIFICATION.md](docs/SYSTEM_SPECIFICATION.md) — Business rules, grading/attendance formulas, file allowlists, notification/audit matrices & NFRs
- [docs/WORKFLOW_DIAGRAMS.md](docs/WORKFLOW_DIAGRAMS.md) — Lifecycle & state transition diagrams (Mermaid)
- [docs/openapi.yaml](docs/openapi.yaml) — OpenAPI 3.1 REST API contract

## Prerequisites

- **Node.js** `>= 20.9.0`
- **PostgreSQL** `>= 16.0` (local or cloud)
- **Canonical Timezone:** `Asia/Colombo` (`UTC+05:30`)
- **Supported Browsers:** Latest 2 releases of Chrome, Edge, Firefox (responsive down to `360px` viewport)

## Environment Setup

Copy `.env.example` to `.env` at the repository root and configure:

- `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)
- `JWT_SECRET` (minimum 32-character cryptographically random secret)
- `GEMINI_API_KEY` & `GEMINI_MODEL` (for the Student AI Learning Assistant)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (for Password Reset OTP emails)
- `CORS_ORIGIN` (optional, defaults include `http://localhost:3000`)

## Common Commands

```bash
# Install dependencies & build shared contracts
npm install
npm --workspace @lpf/shared run build

# Run database migrations / seed
npm run db:migrate

# Start API (port 4000) and Web (port 3000) concurrently
npm run dev

# Verification
npm run lint
npm test
npm run typecheck
npm run build
```
