# SpendIQ — Implementation Roadmap

| | |
|---|---|
| Status | Proposed |
| Related | [Product requirements](PRODUCT_REQUIREMENTS.md) · [Architecture](ARCHITECTURE.md) |

The roadmap is incremental: every phase ends with a working, tested, deployable system. Each phase is delivered as one or more small PRs with passing CI.

## Definition of Done (applies to every phase)

- Code typed and linted (ruff + mypy; eslint + `tsc --noEmit`).
- Unit and integration tests for new behaviour; cross-user isolation tests for new endpoints.
- Alembic migration included and reversible (`upgrade` and `downgrade` tested in CI).
- OpenAPI schema updated; frontend types regenerated.
- Security checklist in [SECURITY.md §12](SECURITY.md#12-security-checklist-for-every-pr) satisfied.
- Docs updated when behaviour or design changes.

## Phase overview

| Phase | Scope | Release |
|---|---|---|
| 0 | Repository foundation, tooling, CI | **MVP — Day 1** |
| 1 | Authentication and user profile | **MVP — Day 1** |
| 2 | Accounts, categories, transactions, multi-currency | **MVP — Day 1–2** |
| 3 | Budgets and dashboard | **MVP — Day 2** |
| 4 | AI receipt scanning | **MVP — Day 2 (stretch)** |
| 5 | Bank statement import, duplicate detection, reconciliation | P1 |
| 6 | Predictive cash flow | P1 |
| 7 | What-if scenario simulation | P2 |
| 8 | Conversational AI assistant | P2 |
| 9 | Production hardening and launch readiness | P1–P2 |

---

## Phase 0 — Foundation

**Scope**
- Monorepo layout from [ARCHITECTURE.md §5](ARCHITECTURE.md#5-proposed-monorepo-structure).
- `apps/api`: FastAPI app factory, settings, DB session, Alembic, `/health`, error handler (RFC 9457), structured logging.
- `apps/web`: Vite + React + TS + Tailwind + shadcn/ui, routing, API client, layout shell.
- `docker-compose.yml`: `db` (PostgreSQL 16), `api`, `web`; `.env.example`.
- GitHub Actions CI: backend lint/type/test (Postgres service), frontend lint/type/test/build.
- Pre-commit hooks (ruff, eslint/prettier).

**Acceptance criteria**
- [ ] `docker compose up` starts all services; `GET /api/v1/health/ready` returns `200` with DB connected.
- [ ] The web app loads and shows the app shell at `http://localhost:5173`.
- [ ] `alembic upgrade head` and `downgrade base` succeed on an empty database.
- [ ] CI runs on every PR and fails on lint, type or test errors.
- [ ] No secrets committed; `.env.example` documents every variable.

## Phase 1 — Authentication and profile

**Scope**: `users`, `refresh_tokens`, `audit_events` tables; register, login, refresh, logout, `GET/PATCH /me`; login and register pages; protected routes; silent token refresh.

**Acceptance criteria**
- [ ] A user can register (base currency default AED), log in, refresh the session and log out.
- [ ] Passwords stored as Argon2id hashes; plain passwords never logged.
- [ ] Refresh token is an `HttpOnly`, `Secure`, `SameSite=Strict` cookie and rotates on every refresh; reusing an old refresh token revokes the session family.
- [ ] Invalid credentials return a generic `401`; repeated failures are rate-limited (`429`).
- [ ] Unauthenticated requests to protected endpoints return `401`; the SPA redirects to login.
- [ ] Tests cover happy path, wrong password, expired token, token reuse.

## Phase 2 — Core ledger and multi-currency

**Scope**: `currencies`, `fx_rates` (seeded: USD/AED peg + INR rates), `accounts`, `categories` (seeded defaults), `transactions` incl. transfers; `core/money.py`; CRUD endpoints; accounts page; transactions list with filters and create/edit form; transfer form.

**Acceptance criteria**
- [ ] User can create accounts in AED, INR and USD with opening balances.
- [ ] User can create, edit and soft-delete income and expense transactions; list is filterable by date range, account, category, type and text, with cursor pagination.
- [ ] Every transaction stores amount, currency, FX rate, rate source, base amount and base currency; a 1,000 INR expense for an AED user shows the correct AED value for the seeded rate on that date.
- [ ] A transfer from an AED account to an INR account creates two linked legs atomically; deleting it removes both; transfers are excluded from income/expense totals.
- [ ] Account balances (native and base currency) equal opening balance plus transactions.
- [ ] Money is exchanged as decimal strings; rounding tests for `core/money.py` pass (half-even, 2 minor units).
- [ ] Editing with a stale `version` returns `409`.
- [ ] User B cannot read, edit or reference user A's accounts, categories or transactions (tests).
- [ ] Every create/update/delete writes an audit event.

## Phase 3 — Budgets and dashboard

**Scope**: `budgets` table; budget endpoints incl. copy-month; analytics endpoints (summary, spending by category, trend); dashboard page with Recharts (summary cards, category donut, 6–12 month trend, budget progress, account balances); budgets page.

**Acceptance criteria**
- [ ] User can set an overall and per-category monthly budget, and copy last month's budgets.
- [ ] Budget status is `on_track` < 80%, `at_risk` 80–100%, `over` > 100%, computed in base currency; parent category budgets include sub-categories.
- [ ] Dashboard shows income, expenses, net and savings rate for the selected month, matching the sum of the underlying transactions (verified by tests with fixed data).
- [ ] Charts render correctly with zero data (empty states) and with mixed-currency data.
- [ ] Dashboard API responds in < 1 s for 10,000 transactions (seeded performance test).
- [ ] Playwright: register → create account → add transactions → set budget → dashboard reflects values.

## Phase 4 — AI receipt scanning (MVP stretch)

**Scope**: `documents`, `receipts` tables; `StorageBackend` (local); `ai` module with OpenAI client wrapper and versioned prompt; structured-output schema `ReceiptExtraction`; background extraction + polling; review/confirm UI with image preview.

**Acceptance criteria**
- [ ] User uploads a JPEG/PNG/PDF ≤ 10 MB; other types return `415`, larger files `413`.
- [ ] Extraction returns merchant, date, total, currency, VAT amount, TRN (if present), suggested category and per-field confidence, validated against the Pydantic schema.
- [ ] No transaction is created until the user confirms; the user can edit every field first.
- [ ] Confirmed receipts create a transaction with `source = "receipt"` and the file attached.
- [ ] Uploading the same file twice returns `409` with the existing receipt.
- [ ] AI failures/timeouts leave the receipt in `failed` with a retry option; the app stays usable.
- [ ] Automated tests use a fake OpenAI client (no network); a manual evaluation script reports accuracy on a labelled sample set.
- [ ] Image EXIF data stripped; files only downloadable by their owner.

---

## Phase 5 — Statement import, duplicates and reconciliation (P1)

**Scope**: `import_batches`, `import_rows`, `duplicate_candidates`; CSV parser with bank presets and AI-assisted column mapping/categorisation; staged review UI; atomic commit; duplicate candidates review; account reconciliation; `pg_trgm`.

**Acceptance criteria**
- [ ] User uploads a CSV for an account, maps columns (or a preset/AI suggestion is applied), and previews parsed rows before anything is saved.
- [ ] Importing the same statement twice creates **zero** new transactions; all rows are flagged `exact_duplicate`.
- [ ] Overlapping statements import only the non-overlapping rows.
- [ ] A receipt-created transaction and its matching bank line (same amount, ±3 days) appear as a duplicate candidate with score and reasons.
- [ ] Resolving a candidate (merge / keep both / dismiss) is atomic and audited; nothing is deleted automatically.
- [ ] Commit is all-or-nothing and idempotent (retrying a commit does not double-insert).
- [ ] Account numbers/IBANs are redacted before storage in `raw` and before any AI call.
- [ ] Reconciliation shows the difference between computed balance and the statement closing balance.

## Phase 6 — Predictive cash flow (P1)

**Scope**: recurring-series detection; daily balance projection 30/60/90 days with confidence band; low-balance threshold warnings; forecast chart.

**Acceptance criteria**
- [ ] Monthly salary, monthly subscriptions and quarterly rent cheques in seeded data are detected as recurring with correct cadence.
- [ ] User can confirm or ignore detected series; ignored series are excluded from projections.
- [ ] Projection is deterministic for the same input data (snapshot tests).
- [ ] A warning is shown when the projected balance drops below the user's threshold, with the expected date.
- [ ] Forecast API < 2 s for 2 years of history.

## Phase 7 — What-if scenarios (P2)

**Scope**: scenario parameter schema (income change, recurring expense, one-off, FX change, rent change); simulate vs baseline; save/load scenarios; comparison chart.

**Acceptance criteria**
- [ ] Adding "car loan AED 1,800/month from next month" lowers the projected end balance by exactly 1,800 × number of instalments in the horizon.
- [ ] An AED/INR rate change adjusts INR-denominated recurring items correctly.
- [ ] Baseline and scenario are shown side by side (end balance, minimum balance and date, savings rate).
- [ ] Scenarios can be saved, renamed, re-run and deleted.

## Phase 8 — Conversational AI assistant (P2)

**Scope**: conversations/messages tables; tool-calling loop with read-only tools from [API_SPECIFICATION.md §4](API_SPECIFICATION.md#4-assistant-tool-contracts--p2); SSE streaming; chat UI; proposed-action confirmation; usage limits.

**Acceptance criteria**
- [ ] "How much did I spend on dining last month?" returns the same figure as the analytics endpoint, with the period cited.
- [ ] Every number in an answer originates from a tool result (verified by tests with a scripted fake model and by logging tool calls).
- [ ] The assistant cannot access other users' data (tools ignore any user identifier in model arguments).
- [ ] The assistant never writes data directly; proposed actions require a UI confirmation.
- [ ] Per-user daily message/token limits enforced (`429`).
- [ ] Users can delete conversations; retention purge job documented.

## Phase 9 — Production hardening (P1–P2)

**Scope**: S3-compatible storage; FX rate provider + scheduled job (introduce worker queue); data export and account deletion; MFA; error tracking; backups and restore drill; deployment pipeline to the chosen host; privacy notice; accessibility audit; Arabic/RTL readiness.

**Acceptance criteria**
- [ ] Production deployment from `main` via CI with migrations run automatically.
- [ ] Restore from backup tested and documented.
- [ ] Users can export all their data and delete their account; deletion purges files and rows within 30 days.
- [ ] Security headers, CORS and HTTPS verified; dependency audit clean of high/critical issues.
- [ ] Core flows pass an automated accessibility check (axe) in Playwright.

---

## Two-day MVP

### Scope

| Included | Excluded (later phases) |
|---|---|
| Email/password auth | Statement import, reconciliation |
| Accounts in AED/INR/USD with seeded FX rates | Live FX rate provider |
| Income, expense and transfer transactions | Cash-flow forecast, scenarios |
| Default + custom categories | AI assistant |
| Monthly budgets with progress | Data export / account deletion, MFA |
| Dashboard (summary, category breakdown, trend, budgets, balances) | Cloud deployment, S3 storage |
| AI receipt scanning with review/confirm *(stretch)* | Mobile app, households |
| Docker Compose, CI, unit/integration/e2e tests | |

### Plan

| Day | Block | Output |
|---|---|---|
| 1 | Morning | Phase 0: scaffolding, Compose, CI green |
| 1 | Afternoon | Phase 1: auth end-to-end; Phase 2 backend (models, migrations, money utils, CRUD + tests) |
| 2 | Morning | Phase 2 frontend (accounts, transactions, transfers); Phase 3 budgets + analytics API |
| 2 | Afternoon | Phase 3 dashboard UI; Playwright happy path; Phase 4 receipt scanning if time allows |

### MVP acceptance (demo script)

1. `docker compose up` on a clean machine starts the stack; CI is green on `main`.
2. Register a new user with base currency AED.
3. Create "ENBD Current" (AED) and "HDFC Savings" (INR) accounts.
4. Add salary income (AED 18,000), rent, groceries and dining expenses.
5. Transfer AED 5,000 to the INR account at a specified rate; both balances update.
6. Set a Dining budget of AED 800 and see its status change as expenses are added.
7. Dashboard shows correct income, expenses, net, savings rate, category chart and trend.
8. *(Stretch)* Upload a receipt photo, review the extracted values, confirm, and see the new transaction.
9. A second user sees none of the first user's data.

### Risks to the two-day timeline

| Risk | Mitigation |
|---|---|
| Receipt extraction quality/latency | Kept as the last, optional item; mocked in tests |
| Multi-currency edge cases | Restrict to 3 currencies, seeded rates, central money module with tests first |
| Scope creep in UI polish | Use shadcn/ui defaults; polish after MVP |
| OpenAI API key availability | Needed only for Phase 4; everything else works without it |
