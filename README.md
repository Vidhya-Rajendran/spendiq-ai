# SpendIQ

**AI-powered personal financial intelligence for UAE residents and expatriates.**

SpendIQ goes beyond expense tracking: it manages income and expenses across AED, INR and USD accounts (reported in AED by default), tracks monthly budgets, scans receipts with AI, imports bank statements without creating duplicates, forecasts cash flow, simulates "what-if" scenarios and answers questions about your finances in plain language.

> **Status:** Phase 0 (application scaffold): FastAPI + React shell, PostgreSQL, Docker Compose and CI. No authentication or financial features yet — see the [implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md).

## Features

| Feature | Release |
|---|---|
| Income and expense management | MVP |
| Multi-currency (AED, INR, USD) with stored per-transaction exchange rates (illustrative rates in the MVP) | MVP |
| Monthly budgets | MVP |
| Financial dashboard and analytics | MVP |
| Basic what-if scenario simulator | MVP |
| AI receipt scanning | MVP stretch (may move to P1) |
| Bank statement import (generic CSV, then Emirates NBD, ADCB, HDFC, SBI adapters) | P1 |
| Transaction reconciliation and duplicate detection | P1 |
| Predictive cash flow | P1 |
| Conversational AI financial assistant | P2 |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Recharts |
| Backend | Python, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL |
| AI | OpenAI API (structured outputs, tool calling) |
| Infrastructure | Docker, Docker Compose, GitHub Actions |
| Testing | Pytest, Vitest, Playwright |

## Architecture at a glance

A **modular monolith**: one FastAPI service organised by domain modules, a React single-page app, and one PostgreSQL database. All AI calls go through the backend; AI extracts and explains, deterministic `Decimal`-based code calculates, and the user confirms every change. Development and demos use synthetic data only. Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Repository layout

```
spendiq-ai/
├── apps/
│   ├── api/          # FastAPI backend (modules, Alembic migrations, tests)
│   └── web/          # React + Vite frontend
├── e2e/              # Playwright end-to-end tests
├── docs/             # Product and technical documentation
├── .github/workflows/
├── docker-compose.yml
└── .env.example
```

## Documentation

| Document | Contents |
|---|---|
| [Product requirements](docs/PRODUCT_REQUIREMENTS.md) | Vision, personas, functional and non-functional requirements, open questions |
| [Architecture](docs/ARCHITECTURE.md) | Architecture style, components, key decisions, monorepo structure, testing |
| [Database design](docs/DATABASE_DESIGN.md) | Schema, entity relationships, constraints, integrity rules |
| [API specification](docs/API_SPECIFICATION.md) | REST conventions, endpoints, payloads, assistant tools |
| [Implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md) | Phases, acceptance criteria, two-day MVP |
| [Security](docs/SECURITY.md) | Security, privacy and financial data integrity |

## Getting started

### Prerequisites

- Docker with Docker Compose v2
- For running services outside Docker: Python 3.12 with [uv](https://docs.astral.sh/uv/), Node.js 22 with npm

### Run the full stack

```bash
cp .env.example .env          # optional: local-only defaults are built in
docker compose up --build
```

| Service | URL |
|---|---|
| Web app | http://localhost:5173 |
| API (via the web origin) | http://localhost:5173/api/v1/health/ready |
| API docs (non-production only) | http://localhost:8000/api/v1/docs |
| PostgreSQL | `localhost:5432` (bound to 127.0.0.1) |

The API container applies Alembic migrations on start. The Vite dev server proxies `/api` to the API, so the browser talks to a single origin, as it will in production behind a reverse proxy. Source folders are bind-mounted, so backend and frontend reload on change. Stop with `docker compose down` (add `--volumes` to delete the database).

### Backend (`apps/api`)

```bash
cd apps/api
uv sync                                   # installs Python 3.12 deps into .venv
uv run ruff check . && uv run ruff format --check .
uv run mypy
uv run pytest                             # needs PostgreSQL; see TEST_DATABASE_URL in .env.example
uv run alembic upgrade head               # apply migrations to DATABASE_URL
uv run uvicorn --factory app.main:create_app --reload   # run the API on the host
```

`docker compose up db` provides PostgreSQL with a `spendiq_test` database for the integration tests.

### Frontend (`apps/web`)

```bash
cd apps/web
npm ci
npm run dev          # http://localhost:5173, proxies /api to API_PROXY_TARGET (default http://localhost:8000)
npm run lint && npm run format:check && npm run typecheck
npm test
npm run build
```

### End-to-end tests (`e2e`)

With the stack running (`docker compose up --build`):

```bash
cd e2e
npm ci && npx playwright install chromium
npx playwright test   # desktop 1280px, tablet 768px and mobile 375px
```

### Quality gates

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs backend lint, format, type checks, migrations and tests against PostgreSQL 16; frontend lint, format, type checks, tests and build; Playwright against `docker compose`; and a gitleaks secret scan. Optional local hooks: `pre-commit install` (see [`.pre-commit-config.yaml`](.pre-commit-config.yaml)).

Never commit `.env` files or real financial data; use synthetic data only.
