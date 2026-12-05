# SpendIQ

**AI-powered personal financial intelligence for UAE residents and expatriates.**

SpendIQ goes beyond expense tracking: it manages income and expenses across AED, INR and USD accounts (reported in AED by default), tracks monthly budgets, scans receipts with AI, imports bank statements without creating duplicates, forecasts cash flow, simulates "what-if" scenarios and answers questions about your finances in plain language.

> **Status:** Architecture and planning, awaiting approval. No application code yet — see the [implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md).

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

## Planned repository layout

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

Setup instructions will be added in Phase 0. The target developer experience is:

```bash
cp .env.example .env
docker compose up
# API: http://localhost:8000/api/v1/docs   Web: http://localhost:5173
```
