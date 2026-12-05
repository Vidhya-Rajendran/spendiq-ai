# SpendIQ — Architecture

| | |
|---|---|
| Status | Approved direction (modular monolith); details under review |
| Related | [Database design](DATABASE_DESIGN.md) · [API specification](API_SPECIFICATION.md) · [Security](SECURITY.md) · [Roadmap](IMPLEMENTATION_ROADMAP.md) |

## 1. Architectural drivers

1. **Financial correctness** — exact `Decimal` arithmetic, deterministic and independently testable calculations, reproducible currency conversion, auditable changes.
2. **Privacy** — highly sensitive personal financial data; strict per-user isolation; minimal data sent to AI; synthetic data only in development and demos.
3. **AI as an assistant, not an authority** — AI extracts and explains; deterministic code calculates; the user confirms every write. AI never invents transaction values or performs financial calculations.
4. **Small team, fast iteration** — one deployable backend, one frontend, simple local setup.
5. **Cloud-agnostic and deployment-ready** — standard containers and environment-based configuration; no dependency on a specific cloud provider's proprietary services.
6. **Room to grow** — clear module boundaries and extension points (exchange-rate providers, bank statement adapters, households) without building them before they are needed.

## 2. Architecture style: modular monolith

A single FastAPI service organised into domain modules, a React single-page app, and one PostgreSQL database.

**Why not microservices?** The domains share one data model (transactions) and one user. Microservices would add network boundaries, distributed transactions and operational cost with no benefit at this scale. Module boundaries inside the monolith keep the option to extract a service later.

**Deliberately not in the MVP:** message brokers, Redis, Kubernetes, a separate auth service, a vector database, event sourcing, cloud-specific services. §10 lists the trigger for adopting each.

```mermaid
flowchart LR
    U[User browser] -->|HTTPS, same site| WEB[React SPA<br/>static build]
    WEB -->|REST /api/v1 JSON| API[FastAPI modular monolith]
    API --> DB[(PostgreSQL 16)]
    API --> FS[(File storage<br/>local volume → S3-compatible)]
    API -->|Structured outputs<br/>Tool calling| OAI[OpenAI API]
    API -.->|Later: ExchangeRateProvider| FX[Live FX provider]
```

## 3. Components

### 3.1 Frontend (`apps/web`)

| Concern | Choice |
|---|---|
| Build / language | Vite + React + TypeScript (`strict`) |
| UI | Tailwind CSS + shadcn/ui (Radix primitives, accessible) |
| Charts | Recharts |
| Routing | React Router |
| Server state | TanStack Query (caching, retries, invalidation after mutations) |
| Forms / validation | react-hook-form + Zod |
| API types | Generated from the backend OpenAPI schema (`openapi-typescript`) so frontend and backend never drift |
| Money display | `Intl.NumberFormat` with currency code; amounts arrive as decimal **strings** and are only formatted, never used for arithmetic in the browser |

Structure is feature-based (`features/dashboard`, `features/transactions`, `features/budgets`, `features/scenarios`, …) with shared `components/ui` (shadcn) and `lib/` (API client, formatting).

#### UI design principles (premium SaaS style)

- **Design tokens** — colours, radii, spacing and typography defined once as Tailwind/shadcn CSS variables; light and dark themes.
- **Layout** — collapsible sidebar navigation on desktop; top bar + slide-over navigation on mobile; content constrained to readable widths.
- **Responsive** — designed mobile-first and verified at 375 px, 768 px and 1280 px.
- **Finance-grade numbers** — tabular numerals, right-aligned amounts, explicit currency codes, consistent colour semantics (income/expense/over-budget) never relying on colour alone.
- **Polish** — skeleton loaders, helpful empty states, inline validation, toast feedback, keyboard-accessible dialogs.
- **Transparency** — illustrative exchange rates and AI-suggested values are visibly labelled.
- **Accessibility** — WCAG 2.1 AA contrast and keyboard navigation for core flows.

### 3.2 Backend (`apps/api`)

FastAPI + SQLAlchemy 2.0 + Alembic + Pydantic v2, Python 3.12.

**Layering inside every module:**

```
router.py    HTTP: request parsing, auth dependency, status codes. No business logic.
schemas.py   Pydantic request/response models (API contract).
service.py   Use cases: loads data, calls pure finance functions, owns the DB transaction.
models.py    SQLAlchemy ORM models.
```

A separate repository layer is **not** introduced up front; services use the SQLAlchemy session directly.

#### Pure finance core (`app/finance/`)

All financial calculations live in one framework-free package of **pure functions**: inputs are plain dataclasses/`Decimal`s, outputs are values; no database, HTTP, clock or AI access.

| Module | Responsibility |
|---|---|
| `money.py` | `Money` value type, quantisation per currency minor units, `ROUND_HALF_EVEN` |
| `fx.py` | Conversion and cross-rate maths given explicit rates |
| `budgets.py` | Spent/remaining/percentage/status |
| `analytics.py` | Savings rate, period comparisons |
| `scenarios.py` | What-if projection engine |
| `fingerprint.py` | Description normalisation and duplicate fingerprints |
| `forecast.py` (P1) | Recurring detection and cash-flow projection |

Rules: the current date and all rates are passed in as arguments, so results are deterministic; floats are banned (ruff rule); the package may not import FastAPI, SQLAlchemy or OpenAI (enforced with ruff `banned-api`). Each function has table-driven unit tests with hand-calculated expected values.

**Modules**

| Module | Responsibility | Phase |
|---|---|---|
| `core` | Settings, DB session, security (hashing, JWT), access scope, errors, logging | MVP |
| `auth` / `users` | Registration, login, refresh, profile | MVP |
| `accounts` | Financial accounts and balances | MVP |
| `categories` | System + user categories | MVP |
| `transactions` | Ledger CRUD, transfers, filtering | MVP |
| `fx` | Exchange-rate storage, lookup and conversion; provider interface | MVP |
| `budgets` | Monthly budgets and progress | MVP |
| `analytics` | Dashboard aggregates | MVP |
| `scenarios` | Basic what-if simulator (stateless) | MVP |
| `documents` | File upload/storage abstraction | MVP (with receipts) |
| `receipts` | AI receipt extraction + confirmation | MVP stretch |
| `ai` | Thin OpenAI client wrapper, versioned prompts, usage accounting | MVP stretch |
| `imports` | Generic CSV import, bank adapters, staging, commit | P1 |
| `reconciliation` | Duplicate detection, balance reconciliation | P1 |
| `forecasting` | Recurring detection, daily cash-flow projection | P1 |
| `assistant` | Conversational AI with tool calling | P2 |
| `demo` | Synthetic data generator (CLI, dev/demo only) | MVP |

**Dependency rule:** modules call each other only through `service.py`; routers never import another module's models; `assistant` depends on other services, never the reverse.

### 3.3 Database

PostgreSQL 16. Money is `NUMERIC`, timestamps `timestamptz`, UUID primary keys, schema changes only via Alembic. Details in [DATABASE_DESIGN.md](DATABASE_DESIGN.md).

Integration tests run against a real PostgreSQL (Docker), not SQLite, because NUMERIC semantics and constraints matter.

### 3.4 File storage

A `StorageBackend` interface with `LocalStorage` (Docker volume) for development/MVP and `S3Storage` (any S3-compatible service) for deployment. Files are stored under random keys and served only through authenticated API endpoints.

## 4. Key design decisions

### 4.1 Money and currency

- Supported currencies: **AED, INR, USD**. **AED is the default reporting (base) currency**, chosen at registration.
- MVP simplification: the reporting currency cannot be changed once the user has transactions.
- **Original data is always preserved** so other reporting currencies can be supported later: every transaction keeps its original `amount` and `currency` and the exact rate used (`fx_rate`, `fx_rate_id`, `fx_rate_date`, `fx_rate_source`, `fx_rate_detail`). `base_amount` is a derived value for the current reporting currency, never the source of truth. `fx_rates` rows are append-only and cannot be deleted while referenced. A later release can therefore report in another currency by re-converting original amounts with historical rates, without rewriting or losing data.
- Python `Decimal` end-to-end; JSON carries amounts as strings (`"1250.50"`); DB uses `NUMERIC(19,4)` for amounts and `NUMERIC(20,10)` for rates.
- Rounding happens only through helpers in `finance/money.py`, using `ROUND_HALF_EVEN`. Precision and rounding rules:

| Quantity | Storage | Rule |
|---|---|---|
| Entered amounts | `NUMERIC(19,4)` | Accepted with at most the currency's minor units (2 decimals for AED/INR/USD); more decimals → `422`. The 4-decimal storage leaves room for 3-decimal currencies (e.g. KWD, BHD, OMR) without a migration. Max 15 integer digits. |
| Exchange rates | `NUMERIC(20,10)` | Up to 10 decimals. Derived inverse and cross rates are quantised to 10 decimals before use, and the quantised value is the one stored. |
| Converted amount | `NUMERIC(19,4)` | `base_amount = quantise(amount × fx_rate)` to the reporting currency's minor units: exactly **one** rounding step per conversion. |
| Totals, balances, budget spent | computed | Sums of stored, already-rounded amounts; no further rounding, so totals equal the sum of displayed rows. |
| Percentages (savings rate, budget used) | computed | Quantised to 2 decimals for output; budget status thresholds compare the unrounded value. |
| Scenario projections | computed | Percentage adjustments apply to the baseline; each monthly value is quantised to 2 decimals before accumulation. |
| Transfer effective rate | computed | `in.amount / out.amount`, quantised to 10 decimals; informational only. |

- `app/finance` runs in an explicit `decimal` context (precision 28, `ROUND_HALF_EVEN`, traps for `InvalidOperation`, `DivisionByZero` and `Overflow`). Constructing money from `float` is rejected. Display formatting never changes stored values.
- Amounts are always positive; direction comes from `type` (`income`, `expense`, `transfer`) and the transfer leg.
- **Internal transfers are never income or expense.** They are stored as two linked `transfer` legs and excluded from analytics, budgets, scenario baselines and forecasts. Credit-card repayments from a bank account are transfers. Transfer fees are recorded as a separate expense.
- **Transfers are atomic.** Only the transfers service creates, edits or deletes legs. It writes both legs, any fee expense and the audit events in **one database transaction**. The generic transaction endpoints reject changes to a single leg. A deferred database check rejects any commit that leaves a transfer group without exactly one `out` and one `in` leg (see [DATABASE_DESIGN.md §3.7](DATABASE_DESIGN.md#37-transactions--mvp)).
- Account balances are **computed** (opening balance + transactions), not stored.

### 4.2 Exchange-rate service

```python
class ExchangeRateProvider(Protocol):
    name: str
    def fetch_rates(self, on: date, base: str, quotes: Sequence[str]) -> list[RateQuote]: ...

class IllustrativeSeedProvider:   # MVP: reads a versioned seed file, marks rates as illustrative
class <Live>Provider:             # later: any HTTP rate API, selected by configuration
```

- Providers only **write** rates into the `fx_rates` table (history). Conversions always **read** from `fx_rates`, never call a provider directly, so every conversion is reproducible.
- MVP rates are synthetic and **labelled illustrative** in the database (`source = 'illustrative'`), the API (`is_illustrative: true`) and the UI (badge).
- Lookup: the latest rate on or before the transaction date; direct pair → inverse → cross via USD, with the derived rate quantised to 10 decimal places.
- **Each converted transaction stores the rate used**: `fx_rate`, `fx_rate_id` (the stored rate row; component rates in `fx_rate_detail` for cross rates), `fx_rate_date`, `fx_rate_source`, `base_amount`, `base_currency`. Historical reports never change when new rates arrive.
- Users may override the rate on a transaction (e.g. the actual exchange-house rate); stored with `fx_rate_source = 'manual'`.

### 4.3 Authentication and authorisation

- Email + password, Argon2id hashing, access JWT (15 min, kept in memory only) + rotating refresh token (14 days, `HttpOnly; Secure; SameSite=Strict` cookie, stored hashed, reuse detection). Details in [SECURITY.md §2](SECURITY.md#2-authentication-and-session-management).
- **Same-site deployment is a requirement**, because the refresh cookie is `SameSite=Strict`:
  - Default: **one origin**. A reverse proxy serves the SPA at `https://app.<domain>/` and forwards `/api/*` to the API, so no CORS is needed. In development the Vite dev server proxies `/api` the same way.
  - Allowed alternative: sibling subdomains of one registrable domain (e.g. `app.` and `api.`), with CORS allowing only the app origin.
  - Not supported: the SPA and API on different registrable domains, or on platform default domains that are on the Public Suffix List (e.g. separate `*.vercel.app` and `*.onrender.com` hosts). Browsers treat these as cross-site and would not send the cookie.
  - TLS everywhere outside local development, with HSTS. The API trusts `X-Forwarded-*` headers only from the proxy.
- CSRF: the only cookie-authenticated endpoints (`/auth/refresh`, `/auth/logout`) also require a custom header and an `Origin` matching the configured app origin. All other endpoints use the bearer token.
- **Strict user-level isolation via one access-scope component.** Every request builds a `Principal(user_id)`; services obtain data only through `scope.owned(Model)` / `scope.get_owned_or_404(Model, id)`, which apply the ownership filter. No service writes its own `WHERE user_id = …`.

### 4.4 Household-ready ownership (not implemented in MVP)

Every user-owned row has `user_id` (owner). Shared household expenses and budgets are a future release. **Supporting them will need schema migrations, role-based permissions, API and UI changes, not just a different ownership filter.** The MVP builds nothing household-related, but keeps that work contained:

- All data access goes through the access scope (§4.3), and services receive a `Principal` rather than a bare `user_id`. The scope can therefore grow from an ownership filter into permission checks (`authorize(principal, action, resource)`) without rewriting every service.
- `audit_events` already record the acting user, which households will need to tell the actor apart from the owner.
- Originals and historical rates are preserved (§4.1), so household totals can be converted into a household reporting currency even when members use different ones.
- No household tables, columns, roles or endpoints exist until that release.

Anticipated changes for the household release:

| Area | Change |
|---|---|
| Membership | New `households`, `household_members (household_id, user_id, role)` and `household_invitations` tables |
| Roles and permissions | Roles such as `owner`, `admin`, `member`, `viewer`, mapped to actions (view, create, edit, delete, manage budgets, manage members), checked per action rather than as a row filter alone |
| Shared data | Nullable `household_id` on `accounts`, `categories`, `budgets` (later `scenarios`); `NULL` = personal |
| Transactions | `created_by_user_id` (backfilled from `user_id`); visibility follows the account |
| Constraints | Per-user unique keys (account name, category name, budget per category and month) become per-owner partial unique indexes |
| Reporting | Household reporting currency; household totals re-convert original amounts with historical rates |
| Leaving or deleting an account | Rules for shared rows when a member leaves (e.g. ownership transfers to the household) |
| API and UI | Household and invitation endpoints, a personal/household scope switcher, owner shown on shared resources |

The schema migrations are listed in [DATABASE_DESIGN.md §7](DATABASE_DESIGN.md#7-future-households-not-in-mvp).

### 4.5 AI integration

All OpenAI calls go through the backend `ai` module; the API key never reaches the browser.

| Feature | Technique | Guardrails |
|---|---|---|
| Receipt scanning (MVP stretch) | Vision input + **structured outputs** into a Pydantic `ReceiptExtraction` schema | Fields are nullable: unreadable values come back empty, never guessed; arithmetic consistency (line items + VAT vs total) checked in code and flagged; user reviews and confirms before saving |
| Statement column mapping / categorisation (P1) | Structured outputs on a **sample of rows** | Only suggests mappings and categories, never amounts or dates; account numbers/IBANs redacted |
| Assistant (P2) | **Tool calling** to deterministic finance services (`get_spending_summary`, `get_budget_status`, `simulate_scenario`, …) | Tools are read-only and scoped to the current user; numbers in answers must come from tool results; responses cite the data used |

**AI must not invent values or do calculations:** amounts, dates and totals stored in the ledger come from the user, a parsed file, or a user-confirmed extraction; every total, budget figure, projection and conversion is computed by `app/finance`. Model names, timeouts and token limits are configuration. Prompts are versioned and the version is stored with each extraction. Automated tests use a fake AI client (`AI_PROVIDER=fake`); there are no network calls in CI or e2e tests.

### 4.6 What-if scenario simulator (MVP)

Stateless and monthly — deliberately simpler than the P1 daily cash-flow forecast:

1. **Baseline** (computed from data, user-editable in the UI): average monthly income and expenses over the last 3 complete months, excluding transfers; starting savings = sum of current account balances in AED.
2. **Adjustments**: income change (amount or %), expense change (amount or %, optionally per category), recurring commitment (monthly amount, start month, duration), one-off income/expense in a given month.
3. **Projection** for 1–36 months: monthly income, expenses, net savings and cumulative savings for baseline and scenario, plus the difference and the first month cumulative savings go negative.
4. Implemented as a pure function `simulate(baseline, adjustments, months)` in `finance/scenarios.py`; monthly values quantised to 2 decimals before accumulation so displayed series always add up. Percentages apply to the baseline (no compounding).

Saving named scenarios, currency shocks and daily granularity come in P1 (roadmap Phase 8).

### 4.7 Bank statement import (P1)

```python
class StatementAdapter(Protocol):
    key: str                                   # "generic_csv", "emirates_nbd_csv", ...
    def detect(self, sample: bytes) -> float: ...   # confidence 0–1
    def parse(self, data: bytes, mapping: ColumnMapping | None) -> Iterator[ParsedRow]: ...
```

- First implementation: **`GenericCsvAdapter`** with user-defined column mapping (date, description, amount or debit/credit columns, date format, decimal/grouping style).
- Bank-specific adapters for the initial target banks are added later as small classes registered in an adapter registry: **Emirates NBD, ADCB** (AED) and **HDFC, SBI** (INR — e.g. `DD/MM/YY` dates, separate debit/credit columns, Indian digit grouping `1,00,000.00`).
- Parsed rows go to a staging table, are fingerprinted for duplicates, and are committed atomically after user review.

### 4.8 Background work

MVP: receipt extraction runs via FastAPI `BackgroundTasks`; the client polls status; a `retry` endpoint covers jobs interrupted by a restart. Adopt a queue (e.g. `arq` + Redis) only when the triggers in §10 occur.

### 4.9 Duplicate detection (P1)

- **Fingerprint** = SHA-256 of `(account_id, date, amount, currency, normalised description)` → exact duplicates.
- **Fuzzy candidates** = same account and amount, date within ±3 days, description similarity (`pg_trgm`) → scored suggestions.
- Only users resolve candidates; nothing is deleted or merged automatically.

## 5. Synthetic data

- A `demo` CLI (`python -m app.demo seed --seed 42`) generates a deterministic synthetic user: AED salary, quarterly rent cheques, DEWA/telecom bills, groceries, Salik, school fees, and AED → INR remittances into an INR account, plus a USD savings account.
- Test fixtures, receipts (generated images) and sample CSV statements are synthetic. **No real personal financial data is committed or used in demos.**
- The demo command refuses to run when `ENVIRONMENT=production`.

## 6. Proposed monorepo structure

```
spendiq-ai/
├── apps/
│   ├── api/                         # FastAPI backend
│   │   ├── app/
│   │   │   ├── main.py              # App factory, router registration
│   │   │   ├── core/                # config, db, security, access scope, errors, logging
│   │   │   ├── finance/             # pure, deterministic financial calculations
│   │   │   ├── modules/
│   │   │   │   ├── auth/            # router.py, schemas.py, service.py, models.py
│   │   │   │   ├── accounts/
│   │   │   │   ├── categories/
│   │   │   │   ├── transactions/
│   │   │   │   ├── fx/              # service + providers/ (illustrative seed, later live)
│   │   │   │   ├── budgets/
│   │   │   │   ├── analytics/
│   │   │   │   ├── scenarios/
│   │   │   │   ├── documents/
│   │   │   │   ├── receipts/
│   │   │   │   └── ai/              # OpenAI client wrapper, fake client, prompts/
│   │   │   ├── seed/                # currencies, default categories, illustrative FX rates
│   │   │   └── demo/                # synthetic data generator (dev/demo only)
│   │   ├── alembic/
│   │   ├── tests/{unit,integration}/
│   │   ├── pyproject.toml
│   │   └── Dockerfile
│   └── web/                         # React frontend
│       ├── src/
│       │   ├── app/                 # routes, providers, layout, theme
│       │   ├── features/            # auth, dashboard, accounts, transactions, budgets, scenarios, receipts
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

- `apps/*` keeps each app independently buildable with its own toolchain; no cross-language monorepo tool.
- `e2e/` is at the root because it tests the integrated system.
- No shared `packages/` yet; the shared contract is the OpenAPI schema.
- `imports/`, `reconciliation/`, `forecasting/` and `assistant/` modules are added in their phases.

## 7. Environments and delivery

| Environment | How |
|---|---|
| Local | `docker compose up` → PostgreSQL, API (hot reload), web (Vite dev server with `/api` proxy). `.env` from `.env.example`. |
| CI (GitHub Actions) | **backend** (ruff, mypy, pytest with Postgres service), **frontend** (eslint, `tsc --noEmit`, vitest, build), **e2e** (Compose stack + Playwright with fake AI). `pip-audit`, `npm audit`, Dependabot. |
| Deployment | Cloud-agnostic: two OCI images (API; web served by a reverse proxy that also forwards `/api` to the API, giving one origin; see §4.3) + managed PostgreSQL + S3-compatible storage, configured only via environment variables (12-factor). Runs on any container platform. Hosting region and data residency are decided before production. |

## 8. Testing strategy

| Level | Tool | Focus |
|---|---|---|
| Unit | Pytest | `app/finance` (money, FX, budgets, scenarios, fingerprints) with hand-calculated cases; transfer exclusion; rounding edge cases |
| Integration | Pytest + real PostgreSQL + `httpx` | Endpoints, auth, **cross-user isolation for every endpoint**, constraints, migrations up/down |
| Frontend | Vitest + React Testing Library | Forms and Zod schemas, money formatting, components |
| End-to-end | Playwright | Register → accounts → transactions/transfer → budget → dashboard → scenario; receipt upload with fake AI; mobile viewport |

## 9. Observability

- Structured JSON logs with request ID and user ID (UUID only).
- `/health` (liveness) and `/health/ready` (DB check).
- Error tracking (e.g. Sentry) after MVP, with PII scrubbing.

## 10. Evolution triggers

| Add | When |
|---|---|
| Live FX provider + scheduled job | After MVP, once a provider and licence are chosen |
| Redis + worker queue | Long-running imports, scheduled jobs, or multiple API replicas |
| S3-compatible storage | First non-local deployment |
| Households (schema migrations, roles and permissions) | Shared household release (§4.4) |
| Read-optimised aggregates | Dashboard queries exceed performance targets |
| Separate AI/import service | AI workload needs independent scaling or isolation |
| pgvector / embeddings | Assistant needs semantic search beyond SQL filters |
