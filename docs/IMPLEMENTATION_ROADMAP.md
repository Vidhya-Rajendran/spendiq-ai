# SpendIQ — Implementation Roadmap

| | |
|---|---|
| Status | Proposed — implementation starts only after explicit approval |
| Related | [Product requirements](PRODUCT_REQUIREMENTS.md) · [Architecture](ARCHITECTURE.md) |

The roadmap is incremental: every phase ends with a working, tested system. Each phase is delivered as one or more small PRs with passing CI.

## Definition of Done (every phase)

- Code typed and linted (ruff + mypy; eslint + `tsc --noEmit`).
- Unit tests for every new function in `app/finance`; integration tests for new endpoints, including cross-user isolation.
- Alembic migration included; `upgrade` and `downgrade` tested in CI.
- OpenAPI schema updated; frontend types regenerated.
- UI works at 375 px, 768 px and 1280 px, in light and dark themes, with loading, empty and error states.
- Only synthetic data in fixtures, seeds and screenshots.
- [Security checklist](SECURITY.md#12-security-checklist-for-every-pr) satisfied; docs updated when behaviour changes.

## Phase overview

| Phase | Scope | Release |
|---|---|---|
| 0 | Repository foundation, tooling, CI, UI shell | **MVP — Day 1** |
| 1 | Authentication, profile, access scope | **MVP — Day 1** |
| 2 | Accounts, categories, transactions, transfers, multi-currency, FX service | **MVP — Day 1–2** |
| 3 | Budgets, dashboard, synthetic demo data | **MVP — Day 2** |
| 4 | Basic what-if scenario simulator | **MVP — Day 2** |
| 5 | AI receipt scanning | **MVP stretch** (deferred to P1 if necessary) |
| 6 | Generic CSV statement import, duplicate detection, reconciliation | P1 |
| 7 | Bank-specific adapters (Emirates NBD, ADCB, HDFC, SBI) | P1 |
| 8 | Predictive cash flow (daily) + advanced scenarios | P1 |
| 9 | Conversational AI assistant | P2 |
| 10 | Production hardening, live FX provider, deployment | P1–P2 |
| 11 | Households (shared expenses and budgets) | Future |

---

## Phase 0 — Foundation

**Scope**
- Monorepo layout from [ARCHITECTURE.md §6](ARCHITECTURE.md#6-proposed-monorepo-structure).
- `apps/api`: app factory, settings, DB session, Alembic, `/health`, `/health/ready`, RFC 9457 error handler, structured logging, empty `app/finance` package with ruff `banned-api` rules.
- `apps/web`: Vite + React + TS + Tailwind + shadcn/ui, React Router, TanStack Query, theme tokens (light/dark), responsive app shell (sidebar / mobile navigation).
- `docker-compose.yml` (PostgreSQL 16, API, web with `/api` proxy) and `.env.example`.
- GitHub Actions CI (backend, frontend); pre-commit hooks.

**Acceptance criteria**
- [ ] `docker compose up` starts all services; `GET /api/v1/health/ready` returns `200` with the DB connected.
- [ ] The app shell renders responsively at 375/768/1280 px with a working theme toggle.
- [ ] `alembic upgrade head` and `downgrade base` succeed on an empty database.
- [ ] CI runs on every PR and fails on lint, type or test errors.
- [ ] Importing `fastapi`, `sqlalchemy` or `openai` inside `app/finance` fails lint.
- [ ] No secrets committed; `.env.example` documents every variable.

## Phase 1 — Authentication, profile and access scope

**Scope**: `users`, `refresh_tokens`, `audit_events`; register, login, refresh, logout, `GET/PATCH /me`; `Principal` + access-scope component; login/register pages; protected routes; single-flight silent refresh in the SPA.

**Acceptance criteria**
- [ ] A user can register (reporting currency defaults to **AED**), log in, refresh the session and log out.
- [ ] Passwords stored as Argon2id hashes; passwords and tokens never appear in logs.
- [ ] Access tokens expire after 15 minutes; refresh tokens after 14 days; expired tokens return `401`.
- [ ] Refresh token is a host-only `HttpOnly; Secure; SameSite=Strict` cookie, rotated on each refresh; reusing a rotated token revokes the token family.
- [ ] `/auth/refresh` and `/auth/logout` return `403` without the `X-Requested-With` header or with a foreign `Origin` (integration tests).
- [ ] The Compose stack serves the SPA and `/api` from one origin, the same topology as deployment.
- [ ] Invalid credentials return a generic `401`; repeated failures are rate-limited (`429`).
- [ ] Owned resources are only reachable through the access scope (code review checklist + test helper that asserts `404` for other users).

## Phase 2 — Core ledger and multi-currency

**Scope**: `currencies`, `fx_rates`, `accounts`, `categories` (seeded defaults), `transactions` incl. transfers; `finance/money.py`, `finance/fx.py`; FX service with `ExchangeRateProvider` interface and `IllustrativeSeedProvider`; CRUD endpoints; accounts, transactions and transfer UI.

**Acceptance criteria**
- [ ] User can create AED, INR and USD accounts with opening balances.
- [ ] User can create, edit and soft-delete income and expense transactions; the list filters by date range, account, category, type and text, with cursor pagination.
- [ ] Every transaction in a non-AED currency stores `fx_rate`, `fx_rate_id`, `fx_rate_date`, `fx_rate_source`, `base_amount` (AED) — e.g. an INR 1,000.00 expense on a date with an illustrative rate of 0.0440 AED/INR stores `base_amount = 44.00`.
- [ ] Adding a newer rate does not change the stored conversion of existing transactions.
- [ ] Illustrative rates are flagged `is_illustrative: true` in API responses and shown with a badge in the UI.
- [ ] Rate lookup uses the latest rate on or before the transaction date; cross rates via USD are deterministic (unit tests).
- [ ] A transfer from an AED account to an INR account creates two linked legs atomically; editing/deleting affects both; **transfers do not change income, expense or budget totals** (tests).
- [ ] Atomicity tests: a failure while writing the second leg or the fee leaves no rows; editing or deleting a single leg via `/transactions` returns `409`; the database rejects a transfer group with a missing or extra leg.
- [ ] Amounts with more than 2 decimals are rejected (`422`); `base_amount` is rounded exactly once, half-even (unit tests with tie cases such as 0.125 → 0.12 and 0.135 → 0.14).
- [ ] Account balances (native and AED) equal opening balance plus transactions.
- [ ] `finance/money.py` and `finance/fx.py` unit tests cover half-even rounding, zero-decimal inputs, cross rates and inverse rates; no floats anywhere in the money path.
- [ ] Editing with a stale `version` returns `409`.
- [ ] User B gets `404` for every read, update, delete or reference of user A's accounts, categories and transactions.
- [ ] Each create/update/delete writes an audit event in the same DB transaction.

## Phase 3 — Budgets, dashboard and synthetic data

**Scope**: `budgets`; budget endpoints incl. copy-month; analytics endpoints (summary, spending by category, trend); `finance/budgets.py`, `finance/analytics.py`; dashboard with Recharts; budgets page; `demo` synthetic data CLI.

**Acceptance criteria**
- [ ] User can set an overall and per-category monthly budget (AED) and copy last month's budgets.
- [ ] Status: `on_track` < 80%, `at_risk` 80–100%, `over` > 100%; parent budgets include sub-categories (unit tests with hand-calculated values).
- [ ] Dashboard shows income, expenses, net savings and savings rate for the selected month, exactly matching the sum of the underlying non-transfer transactions in a fixed integration-test dataset.
- [ ] Charts have empty states and render mixed-currency data in AED.
- [ ] `python -m app.demo seed --seed 42` creates the same synthetic user and 12 months of data every time; it refuses to run in production.
- [ ] Dashboard API responds in < 1 s for 10,000 synthetic transactions.
- [ ] Dashboard is usable at 375 px (cards stack, charts resize).

## Phase 4 — Basic what-if scenario simulator

**Scope**: `finance/scenarios.py` (pure projection engine); `POST /scenarios/simulate` and `GET /scenarios/baseline`; scenario page with editable baseline, adjustment builder and baseline-vs-scenario chart. Stateless (no saved scenarios).

**Acceptance criteria**
- [ ] Baseline = average monthly income and expenses over the last 3 complete months (transfers excluded) and starting savings = current total balance in AED; user can edit baseline values.
- [ ] Supported adjustments: income change (amount or %), expense change (amount or %, optionally per category), recurring commitment (monthly amount, start month, duration), one-off income/expense.
- [ ] Projection over 1–36 months returns monthly income, expenses, net savings and cumulative savings for baseline and scenario, the total difference, and the first month with negative cumulative savings (if any).
- [ ] Example: baseline income 18,000, expenses 12,000, starting savings 10,000; adding a recurring commitment of 1,800/month for 12 months reduces projected 12-month savings from 82,000.00 to 60,400.00 AED (unit test).
- [ ] Same inputs always produce identical outputs; monthly values are quantised before accumulation so totals equal the sum of displayed months.
- [ ] Inputs validated (months 1–36, amounts > 0 where required, percentages between −100 and 1000) with `422` on invalid input.
- [ ] No AI is involved in the calculation.

## Phase 5 — AI receipt scanning (MVP stretch)

**Scope**: `documents`, `receipts`; `StorageBackend` (local); `ai` module with OpenAI wrapper, fake client and versioned prompt; `ReceiptExtraction` structured-output schema; background extraction + polling; review/confirm UI.

**Acceptance criteria**
- [ ] Upload accepts JPEG/PNG/PDF ≤ 10 MB (content-sniffed); others return `415`, larger files `413`.
- [ ] Extraction returns merchant, date, total, currency, VAT, TRN and suggested category with per-field confidence, validated against the schema; unreadable fields are `null`, never guessed.
- [ ] If line items + VAT do not match the total, the review screen flags the mismatch (computed in code).
- [ ] AI-suggested values are labelled; nothing is saved as a transaction until the user confirms, and every field is editable.
- [ ] Confirmed receipts create a `source = "receipt"` transaction with the file attached.
- [ ] Uploading the same file twice returns `409` with the existing receipt.
- [ ] AI failure/timeout sets `failed` with a retry option; the rest of the app is unaffected.
- [ ] Tests and e2e use the fake AI client and synthetic receipt images; EXIF data is stripped.

---

## Phase 6 — Generic CSV import, duplicates and reconciliation (P1)

**Scope**: `import_batches`, `import_rows`, `duplicate_candidates`; `StatementAdapter` interface, adapter registry and `GenericCsvAdapter`; column mapping UI (optional AI-suggested mapping/categories); staged review; atomic commit; duplicate review; account reconciliation; `pg_trgm`.

**Acceptance criteria**
- [ ] User uploads a CSV for an account, maps columns (date, description, amount or debit/credit, date format, number format) and previews rows before anything is saved.
- [ ] Re-importing the same file creates **zero** new transactions; overlapping files import only new rows.
- [ ] A receipt-created transaction and its matching bank line (same amount, ±3 days) appear as a duplicate candidate with score and reasons.
- [ ] Resolving a candidate (merge / keep both / dismiss) is atomic and audited; nothing is deleted automatically.
- [ ] Commit is all-or-nothing and idempotent.
- [ ] AI suggestions never alter parsed dates or amounts.
- [ ] Account numbers/IBANs are redacted before storage and before any AI call.
- [ ] Reconciliation shows the difference between computed balance and a statement closing balance.

## Phase 7 — Bank-specific adapters (P1)

**Scope**: adapters for **Emirates NBD**, **ADCB** (AED) and **HDFC**, **SBI** (INR), each built from synthetic sample files matching the bank's export format.

**Acceptance criteria**
- [ ] Each adapter auto-detects its format (`detect` confidence ≥ 0.9 on its samples, < 0.5 on others).
- [ ] Parsing handles each bank's date format, debit/credit columns, and number grouping (incl. Indian `1,00,000.00`).
- [ ] Adding a new adapter requires only a new class + registration + sample-based tests.

## Phase 8 — Predictive cash flow and advanced scenarios (P1)

**Scope**: `finance/forecast.py` recurring detection; daily balance projection 30/60/90 days with confidence band; low-balance warnings; scenarios extended to daily forecasts, AED/INR rate changes and saved scenarios (`scenarios` table).

**Acceptance criteria**
- [ ] Monthly salary, subscriptions and quarterly rent cheques in synthetic data are detected with correct cadence.
- [ ] Users can confirm or ignore detected series.
- [ ] Projections are deterministic (snapshot tests) and the forecast API responds in < 2 s for 2 years of history.
- [ ] Warnings show when the projected balance drops below the user's threshold, with the date.
- [ ] Scenarios can be saved, renamed, re-run and deleted.

## Phase 9 — Conversational AI assistant (P2)

**Scope**: conversation tables; tool-calling loop with read-only tools ([API §4](API_SPECIFICATION.md#4-assistant-tool-contracts--p2)); SSE streaming; chat UI; proposed-action confirmation; usage limits.

**Acceptance criteria**
- [ ] "How much did I spend on dining last month?" returns the same figure as the analytics endpoint, citing the period.
- [ ] Every number in an answer appears in a tool result for that turn (automated grounding check in tests with a scripted fake model).
- [ ] Tools ignore any user identifier in model arguments; cross-user access is impossible.
- [ ] The assistant never writes data; proposed actions need UI confirmation.
- [ ] Per-user daily limits enforced (`429`); users can delete conversations.

## Phase 10 — Production hardening (P1–P2)

**Scope**: live FX provider behind `ExchangeRateProvider` + scheduled job (introduces worker queue); S3-compatible storage; data export and account deletion; MFA; error tracking; backups and restore drill; cloud-agnostic deployment pipeline; privacy notice; hosting/data-residency decision; accessibility audit; Arabic/RTL readiness.

**Acceptance criteria**
- [ ] Live rates stored with provider name and date; illustrative rates no longer used for new conversions; historical conversions unchanged.
- [ ] Deployment from `main` via CI with automatic migrations, using only container images + environment variables.
- [ ] Restore from backup tested and documented.
- [ ] Users can export all their data and delete their account; deletion purges rows and files within 30 days.
- [ ] Dependency audit clean of high/critical issues; core flows pass an automated axe check.

## Phase 11 — Households (future)

Shared household expenses and budgets with membership, invitations and role-based permissions. Requires the schema migrations in [DATABASE_DESIGN.md §7](DATABASE_DESIGN.md#7-future-households-not-in-mvp) and the authorisation changes in [ARCHITECTURE.md §4.4](ARCHITECTURE.md#44-household-ready-ownership-not-implemented-in-mvp). Scoped when the release is planned.

---

## Two-day MVP

### Scope

**Priority order**: authentication → accounts → transactions (incl. transfers and FX) → dashboard → budgets → what-if simulator. AI receipt scanning is a stretch goal, is not required for MVP acceptance, and moves to P1 if time is short.

| Included | Excluded (later) |
|---|---|
| Email/password + JWT auth with strict per-user isolation | Statement import, bank adapters, reconciliation |
| AED (default reporting), INR, USD accounts | Live FX provider |
| Income, expense and transfer transactions (transfers excluded from totals) | Daily cash-flow forecast, saved scenarios |
| Illustrative seeded FX rates, stored per conversion | AI assistant |
| Default + custom categories, monthly budgets | Data export / deletion, MFA |
| Premium responsive dashboard | Cloud deployment, S3 storage |
| Basic what-if simulator | Households, UAE PASS, mobile apps |
| Synthetic demo data | |
| AI receipt scanning *(stretch)* | |
| Docker Compose, CI, unit/integration/e2e tests | |

### Plan

| Day | Block | Output |
|---|---|---|
| 1 | Morning | Phase 0: scaffolding, Compose, CI green, UI shell |
| 1 | Afternoon | Phase 1 auth end-to-end; Phase 2 backend (`finance` money/FX, models, migrations, CRUD + tests) |
| 2 | Morning | Phase 2 UI; Phase 3 budgets, analytics, dashboard, demo data |
| 2 | Afternoon | Phase 4 scenario simulator; Playwright happy path; Phase 5 receipts only if time remains (otherwise P1) |

### MVP acceptance (demo script, synthetic data)

1. `docker compose up` on a clean machine starts the stack; CI is green.
2. Register; reporting currency defaults to AED.
3. Create "Current account" (AED), "India savings" (INR) and "USD savings" (USD).
4. Add salary (AED 18,000), rent, groceries and dining; add an INR expense and see its AED value with an "illustrative rate" badge.
5. Transfer AED 5,000 to the INR account; balances update, monthly income/expenses do not.
6. Set a Dining budget of AED 800 and watch its status change.
7. Dashboard shows correct totals, savings rate, category chart and trend on desktop and mobile widths.
8. Open the simulator, add "car loan AED 1,800/month for 12 months" and a 10% income increase; compare projected savings.
9. *(Stretch)* Upload a synthetic receipt, review the extracted values, confirm.
10. A second user sees none of the first user's data.

### Risks to the two-day timeline

| Risk | Mitigation |
|---|---|
| Scope (simulator added to MVP) | Simulator is stateless and monthly; receipt scanning is deferred to P1 if needed |
| Multi-currency edge cases | Three currencies, illustrative seeded rates, `finance` tests written first |
| UI polish consuming time | shadcn/ui defaults + design tokens; polish within the Definition of Done, not beyond |
| OpenAI API key availability | Only Phase 5 needs it; fake client everywhere else |
