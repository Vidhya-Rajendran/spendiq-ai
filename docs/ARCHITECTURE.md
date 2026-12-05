# SpendIQ — Architecture

| | |
|---|---|
| Status | Proposed |
| Related | [Database design](DATABASE_DESIGN.md) · [API specification](API_SPECIFICATION.md) · [Security](SECURITY.md) |

## 1. Architectural drivers

1. **Financial correctness** — exact decimal arithmetic, reproducible currency conversion, auditable changes.
2. **Privacy** — highly sensitive personal financial data; strict per-user isolation; minimal data sent to AI.
3. **AI as an assistant, not an authority** — AI extracts and explains; deterministic code calculates; the user confirms writes.
4. **Small team, fast iteration** — one deployable backend, one frontend, simple local setup.
5. **Room to grow** — clear module boundaries so heavy features (imports, forecasting, AI) can be split out later if needed.

## 2. Recommended style: modular monolith

A single FastAPI service organised into domain modules, a React single-page app, and one PostgreSQL database.

**Why not microservices?** The domains share one data model (transactions) and one user. Microservices would add network boundaries, distributed transactions and operational cost with no benefit at this scale. Module boundaries inside the monolith keep the option to extract a service later (e.g. an AI/import worker).

**What we deliberately do not add for the MVP:** message brokers, Redis, Kubernetes, separate auth service, vector database, event sourcing. Each has a documented trigger for adoption in §9.

```mermaid
flowchart LR
    U[User browser] -->|HTTPS| WEB[React SPA<br/>Vite build served as static files]
    WEB -->|REST /api/v1 JSON| API[FastAPI modular monolith]
    API --> DB[(PostgreSQL 16)]
    API --> FS[(File storage<br/>local volume → S3-compatible)]
    API -->|Structured outputs<br/>Tool calling| OAI[OpenAI API]
    API -.->|P1: daily job| FX[FX rate provider]
```

## 3. Components

### 3.1 Frontend (`apps/web`)

| Concern | Choice |
|---|---|
| Build / language | Vite + React + TypeScript (`strict`) |
| UI | Tailwind CSS + shadcn/ui (Radix primitives, accessible) |
| Charts | Recharts |
| Routing | React Router *(recommended addition)* |
| Server state | TanStack Query — caching, retries, invalidation *(recommended addition)* |
| Forms / validation | react-hook-form + zod *(recommended addition)* |
| API types | Generated from the backend OpenAPI schema (`openapi-typescript`) so frontend and backend never drift |
| Money display | `Intl.NumberFormat` with currency; amounts received as decimal **strings**, never parsed into floats for arithmetic |

Structure is feature-based (`features/transactions`, `features/budgets`, …) with shared `components/ui` (shadcn) and `lib/` (API client, formatting).

### 3.2 Backend (`apps/api`)

FastAPI + SQLAlchemy 2.0 + Alembic + Pydantic v2, Python 3.12.

**Layering inside every module:**

```
router.py    HTTP: request parsing, auth dependency, status codes. No business logic.
schemas.py   Pydantic request/response models (API contract).
service.py   Business rules, orchestration, DB transaction boundaries.
models.py    SQLAlchemy ORM models.
```

A separate repository layer is **not** introduced up front; services use the SQLAlchemy session directly. Add one only if a module's queries become complex enough to justify it.

**Modules**

| Module | Responsibility | Phase |
|---|---|---|
| `core` | Settings, DB session, security (hashing, JWT), errors, logging, money/FX utilities | MVP |
| `auth` / `users` | Registration, login, refresh, profile, base currency | MVP |
| `accounts` | Financial accounts and balances | MVP |
| `categories` | System + user categories | MVP |
| `transactions` | Ledger CRUD, transfers, filtering | MVP |
| `fx` | Exchange rates, conversion | MVP |
| `budgets` | Monthly budgets and progress | MVP |
| `analytics` | Dashboard aggregates | MVP |
| `documents` | File upload/storage abstraction | MVP |
| `receipts` | AI receipt extraction + confirmation | MVP |
| `imports` | Statement parsing, staging, commit | P1 |
| `reconciliation` | Duplicate detection, balance reconciliation | P1 |
| `forecasting` | Recurring detection, cash-flow projection | P1 |
| `scenarios` | What-if simulation on top of forecasting | P2 |
| `assistant` | Conversational AI with tool calling | P2 |
| `ai` | Thin OpenAI client wrapper, prompt templates, usage accounting | MVP |

**Module dependency rule:** modules call each other only through `service.py` functions; routers never import another module's models. `assistant` depends on `analytics`, `budgets`, `forecasting`, `scenarios` — never the reverse.

### 3.3 Database

PostgreSQL 16. All money is `NUMERIC`, all timestamps `timestamptz`, UUID primary keys. Schema changes only via Alembic migrations. Details in [DATABASE_DESIGN.md](DATABASE_DESIGN.md).

Integration tests run against a real PostgreSQL (Docker), not SQLite, because NUMERIC semantics, constraints and `NULLS NOT DISTINCT` matter.

### 3.4 File storage

A `StorageBackend` interface with `LocalStorage` (Docker volume) for development/MVP and `S3Storage` (any S3-compatible service) for production. Files are stored under random keys, never under user-supplied names, and are served only through authenticated API endpoints.

## 4. Key design decisions

### 4.1 Money and currency

- Python `decimal.Decimal` end-to-end; JSON carries amounts as strings (`"1250.50"`).
- DB: `NUMERIC(19,4)` for amounts, `NUMERIC(20,10)` for rates.
- Each transaction stores: original `amount` + `currency`, `fx_rate` to the base currency, `base_amount`, `base_currency`. Reports sum `base_amount`, so historical reports do not change when rates change.
- Conversion rounding: `ROUND_HALF_EVEN` to the currency's minor units (2 for AED/INR/USD), centralised in `core/money.py`.
- Amounts are always positive; direction comes from `type` (`income`, `expense`, `transfer`) and transfer leg.
- Account balances are **computed** (opening balance + transactions), not stored, to avoid drift. Cached/materialised later only if profiling demands it.

### 4.2 Authentication

- Email + password, Argon2id hashing.
- Short-lived access JWT (15 min) sent as `Authorization: Bearer`, kept in memory by the SPA.
- Long-lived refresh token (14 days) in an `HttpOnly; Secure; SameSite=Strict` cookie scoped to `/api/v1/auth`, rotated on every use and stored hashed server-side (reuse detection revokes the token family).
- Authorization is per-user ownership; every query is scoped by `user_id` from the token.

### 4.3 AI integration

All OpenAI calls go through the backend `ai` module; the API key never reaches the browser.

| Feature | Technique | Guardrails |
|---|---|---|
| Receipt scanning | Vision input + **structured outputs** into a Pydantic `ReceiptExtraction` schema | Schema-validated; per-field confidence; user confirms before saving |
| Statement column mapping / categorisation (P1) | Structured outputs on a **sample of rows** | Only descriptions/amounts sent, account numbers/IBANs redacted |
| Assistant (P2) | **Tool calling** to deterministic functions: `get_spending_summary`, `get_budget_status`, `list_transactions`, `forecast_cash_flow`, `simulate_scenario`, `convert_currency` | Tools are read-only and auto-scoped to the current user; model never does arithmetic; responses cite tool results |

- Model names, timeouts and token limits are configuration (`OPENAI_MODEL_*`), not code.
- Prompts are versioned files in the `ai` module; the prompt version is stored with each extraction for traceability.
- Token usage is recorded per user for cost control and rate limiting.
- Tests use a fake OpenAI client with recorded fixtures; no network calls in CI.

### 4.4 Background work

MVP: receipt extraction runs via FastAPI `BackgroundTasks`; the client polls the receipt status. Known limitation: a process restart can leave a job `processing`; a `retry` endpoint covers this.

Adopt a real queue (e.g. `arq` + Redis) when **any** of: statement imports exceed request time limits, scheduled jobs are needed (FX rates, forecast refresh), or more than one API replica runs.

### 4.5 Forecasting and scenarios

Deterministic and explainable first — no ML model:

1. Detect recurring series (same merchant/category, similar amount ±10%, regular cadence: weekly, monthly, quarterly, yearly).
2. Project recurring items forward; add variable spending as the trailing 3-month average per category.
3. Confidence band from historical variance.
4. Scenarios are parameter overlays (`+salary`, `+recurring expense`, `one-off`, `fx shock`) applied to the baseline projection.

### 4.6 Duplicate detection

- **Fingerprint** = SHA-256 of `(account_id, date, amount, currency, normalised description)` → exact duplicates.
- **Fuzzy candidates** = same account and amount, date within ±3 days, description similarity (PostgreSQL `pg_trgm`) → scored suggestions.
- Only users resolve candidates; the system never deletes automatically.

## 5. Proposed monorepo structure

```
spendiq-ai/
├── apps/
│   ├── api/                         # FastAPI backend
│   │   ├── app/
│   │   │   ├── main.py              # App factory, router registration
│   │   │   ├── core/                # config, db, security, errors, logging, money
│   │   │   ├── modules/
│   │   │   │   ├── auth/            # router.py, schemas.py, service.py, models.py
│   │   │   │   ├── accounts/
│   │   │   │   ├── categories/
│   │   │   │   ├── transactions/
│   │   │   │   ├── fx/
│   │   │   │   ├── budgets/
│   │   │   │   ├── analytics/
│   │   │   │   ├── documents/
│   │   │   │   ├── receipts/
│   │   │   │   └── ai/              # OpenAI client wrapper, prompts/
│   │   │   └── seed/                # default categories, currencies, dev FX rates
│   │   ├── alembic/                 # migrations
│   │   ├── tests/
│   │   │   ├── unit/
│   │   │   └── integration/
│   │   ├── pyproject.toml
│   │   └── Dockerfile
│   └── web/                         # React frontend
│       ├── src/
│       │   ├── app/                 # routes, providers, layout
│       │   ├── features/            # auth, dashboard, transactions, budgets, receipts...
│       │   ├── components/ui/       # shadcn/ui components
│       │   ├── lib/                 # api client (generated types), money formatting
│       │   └── test/
│       ├── package.json
│       └── Dockerfile
├── e2e/                             # Playwright tests against the full stack
├── docs/
├── .github/workflows/               # ci.yml
├── docker-compose.yml               # db, api, web (dev)
├── .env.example
└── README.md
```

Rationale:

- `apps/*` keeps each app independently buildable with its own toolchain (uv/pip for Python, npm/pnpm for Node); no cross-language monorepo tool is needed.
- `e2e/` lives at the root because it tests the integrated system, not one app.
- No `packages/` shared library yet — the only shared contract is the OpenAPI schema, from which TypeScript types are generated.

## 6. Environments and delivery

| Environment | How |
|---|---|
| Local | `docker compose up` → PostgreSQL, API (hot reload), web (Vite dev server). `.env` from `.env.example`. |
| CI (GitHub Actions) | Jobs: **backend** (ruff, mypy, pytest with Postgres service container), **frontend** (eslint, `tsc --noEmit`, vitest, build), **e2e** (compose stack + Playwright, on PRs to `main`). Dependency audit (`pip-audit`, `npm audit`) and Dependabot. |
| Production | Container images built in CI. Hosting target is an open decision (see PRD §8); any platform that runs two containers + managed PostgreSQL fits. |

## 7. Testing strategy

| Level | Tool | Focus |
|---|---|---|
| Unit | Pytest | Money rounding/conversion, fingerprinting, budget status, forecasting maths |
| Integration | Pytest + real PostgreSQL + `httpx` test client | API endpoints, auth, **cross-user isolation**, constraints, migrations |
| Frontend unit/component | Vitest + React Testing Library | Forms, money formatting, components |
| End-to-end | Playwright | Register → add account → add transaction → budget → dashboard; receipt upload with mocked AI |

AI calls are mocked in all automated tests. A separate, manually-run evaluation script measures receipt extraction accuracy against a labelled sample set.

## 8. Observability

- Structured JSON logs with request ID and user ID (UUID only).
- `/health` (liveness) and `/health/ready` (DB check).
- Error tracking (e.g. Sentry) optional after MVP, with PII scrubbing.

## 9. Evolution triggers

| Add | When |
|---|---|
| Redis + worker queue | Long-running imports, scheduled jobs, or multiple API replicas |
| S3-compatible storage | First non-local deployment |
| Read-optimised aggregates / materialised views | Dashboard queries exceed performance targets |
| Separate AI/import service | AI workload needs independent scaling or isolation |
| pgvector / embeddings | Assistant needs semantic search over transaction history beyond SQL filters |
| Multi-tenant "workspace" entity | Households/shared budgets confirmed as a requirement |
