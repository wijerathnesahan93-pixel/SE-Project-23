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
│   │       ├── modules/     # 13 vertical domain modules (routes, schema, controller, service, repository)
│   │       ├── services/    # StorageService, Gemini AI adapter
│   │       └── __tests__/   # Node test runner unit & security tests
│   └── web/                 # Next.js 15 App Router + React 19 + Tailwind CSS (@lpf/web)
│       └── app/             # Role portals: (admin), (teacher), (student), (parent), (auth)
└── packages/
    └── shared/              # Shared TypeScript contracts, constants & diagnostic tier logic (@lpf/shared)
```

## Prerequisites

- **Node.js** `>= 20.9.0`
- **PostgreSQL** (local or cloud, e.g. Supabase)

## Environment Setup

Copy `.env.example` to `.env` at the repository root and configure:

- `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)
- `JWT_SECRET`
- `GEMINI_API_KEY` (for the Student AI Learning Assistant)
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
npm test
npm run typecheck
npm run build
```
