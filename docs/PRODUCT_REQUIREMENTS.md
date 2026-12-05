# SpendIQ — Product Requirements

| | |
|---|---|
| Status | Revised after stakeholder decisions (see §8) |
| Scope | Product vision, users, functional and non-functional requirements |
| Related | [Architecture](ARCHITECTURE.md) · [Roadmap](IMPLEMENTATION_ROADMAP.md) |

## 1. Vision

SpendIQ is an AI-powered personal financial intelligence platform for UAE residents and expatriates. It goes beyond recording expenses: it explains where money goes, flags problems early (overspending, duplicate charges), and answers forward-looking questions such as *"Can I afford to send AED 5,000 home next month and still hit my savings goal?"*

## 2. Target users

| Persona | Context | Key needs |
|---|---|---|
| **Salaried expatriate** (primary) | Paid monthly in AED; sends remittances home (e.g. India, in INR); may hold USD savings | Multi-currency view, remittance planning, monthly budget |
| **UAE resident household manager** | Manages rent (often paid in 1–4 cheques per year), school fees, utilities | Large irregular expenses, cash-flow forecasting |
| **Freelancer / variable income** | Irregular income in AED/USD | Cash-flow prediction, what-if scenarios |

### UAE-specific context

- No personal income tax; VAT is 5% and printed on most receipts together with the merchant's TRN.
- Rent is commonly paid in a small number of large post-dated cheques, which distorts naive monthly averages.
- Salaries are typically monthly; end-of-service gratuity and annual flight allowances create lump sums.
- AED is pegged to USD (≈ 3.6725 AED per USD); INR floats and matters for remittances.
- Bank statements from UAE banks are available as CSV/XLS/PDF exports; direct bank connectivity (Open Finance) is **out of scope** for now.

## 3. Goals and non-goals

**Goals**

1. Accurate, auditable record of income, expenses and transfers across AED, INR and USD.
2. Fast data entry: manual, receipt photo, and bank-statement import.
3. Actionable insight: dashboards, budgets, cash-flow forecast, what-if simulation, conversational Q&A.
4. Trustworthy by design: deterministic `Decimal` arithmetic, no silent data changes, AI never invents values, user owns and can export/delete data.
5. A modern, responsive, premium SaaS-style experience on desktop and mobile.

**Non-goals (for now)**

- Moving money, payments, or investment advice (SpendIQ is informational only).
- Direct bank API connections / screen scraping.
- Shared household expenses and budgets (planned for a future release; the ownership model stays extensible).
- UAE PASS, social login or managed identity providers.
- Native mobile apps (responsive web only).
- Tax filing.

## 4. Functional requirements

Priority: **MVP** = two-day MVP · **P1** = next increment · **P2** = later.

### 4.1 Accounts and authentication — MVP

- FR-1.1 Register and sign in with email and password.
- FR-1.2 Reporting (base) currency defaults to **AED** (selectable at signup; fixed once transactions exist in the MVP); time zone defaults to Asia/Dubai.
- FR-1.3 Sign out; sessions expire and can be revoked.
- FR-1.4 (P1) Export all personal data (JSON/CSV) and delete the account.

### 4.2 Income and expense management — MVP

- FR-2.1 Create financial accounts (bank, cash, credit card, wallet), each with one currency and an opening balance.
- FR-2.2 Record income, expense and transfer transactions with amount, currency, date, category, merchant, notes.
- FR-2.3 Transfers between the user's own accounts, including across currencies, record both legs (e.g. AED → INR remittance) and the effective rate. Both legs are saved, changed or deleted together, or not at all.
- FR-2.3a **Internal transfers are never counted as income or expenses** — in analytics, budgets, scenarios or forecasts. Transfer fees are recorded as a separate expense.
- FR-2.4 Edit and delete transactions (soft delete, audit trail).
- FR-2.5 List, search and filter transactions by date range, account, category, type, amount, text.
- FR-2.6 Default category set (Groceries, Rent, Utilities, Transport, Dining, Remittance, School Fees, Salary, …), user-defined categories and one level of sub-categories.

### 4.3 Multi-currency — MVP

- FR-3.1 Supported account currencies: AED, INR, USD (extensible list).
- FR-3.2 Each transaction keeps its **original** amount/currency and a **snapshot** of the rate and converted amount in the user's base currency at the transaction date. Originals and historical rates are never overwritten, so other reporting currencies can be supported later.
- FR-3.3 Exchange rates are stored per day. The MVP uses seeded synthetic rates, **clearly labelled as illustrative** in the API and UI. A live provider is integrated later through a provider-independent exchange-rate service interface.
- FR-3.3a The exact rate used for each conversion (value, rate date, source) is stored with the transaction, so historical figures never change.
- FR-3.3b All conversions use `Decimal` arithmetic with explicit precision and rounding rules (half-even to the currency's minor units, one rounding step per conversion).
- FR-3.4 Users may override the rate on a transaction (e.g. the actual rate their exchange house gave).

### 4.4 Dashboard and analytics — MVP

- FR-4.1 Monthly summary: income, expenses, net savings, savings rate (base currency).
- FR-4.2 Spending by category (donut/bar) and trend over the last 6–12 months (line/bar).
- FR-4.3 Account balances per account in native currency and base currency.
- FR-4.4 Budget progress widgets.

### 4.5 Monthly budgets — MVP

- FR-5.1 Set a monthly budget per category and an optional overall monthly budget (base currency).
- FR-5.2 Show spent vs budget and remaining, with status (on track / at risk ≥ 80% / over).
- FR-5.3 Copy last month's budgets to a new month.
- FR-5.4 (P2) Rollover of unused amounts.

### 4.6 AI receipt scanning — MVP stretch (deferred to P1 if necessary)

- FR-6.1 Upload a receipt photo or PDF (JPEG/PNG/PDF, ≤ 10 MB).
- FR-6.2 AI extracts merchant, date, total, currency, VAT amount, TRN and suggested category as structured data with confidence. Unreadable fields are left empty — **the AI never guesses or invents values**; totals are cross-checked in code.
- FR-6.3 User reviews/edits the extraction before a transaction is created — **nothing is saved as a transaction without confirmation**.
- FR-6.4 The receipt image stays attached to the transaction.
- FR-6.5 Re-uploading the same file is detected (content hash).

### 4.7 Bank statement import — P1

- FR-7.1 Upload CSV statements (later: XLSX, PDF) for a chosen account through a **generic CSV import** with user-defined column mapping.
- FR-7.2 Extensible bank-specific adapters, starting with the target banks **Emirates NBD, ADCB, HDFC and SBI** (added after the generic importer). AI may suggest column mappings and categories, never amounts or dates.
- FR-7.3 Preview parsed rows before committing; commit is atomic (all or nothing).
- FR-7.4 Re-importing an overlapping date range never creates duplicates silently.

### 4.8 Reconciliation and duplicate detection — P1

- FR-8.1 Exact duplicates (same account, date, amount, normalised description) are flagged automatically on import.
- FR-8.2 Probable duplicates (e.g. a receipt-created transaction and the matching bank line, ±3 days, same amount) are suggested with a reason and score.
- FR-8.3 User resolves each candidate: merge, keep both, or dismiss. No automatic deletion.
- FR-8.4 Account reconciliation: compare computed balance against a statement closing balance and show the difference.

### 4.9 Predictive cash flow — P1

- FR-9.1 Detect recurring income and expenses (salary, rent cheques, subscriptions, school fees).
- FR-9.2 Project daily balance for the next 30/60/90 days with a confidence range.
- FR-9.3 Warn when projected balance falls below a user-defined threshold.

### 4.10 What-if scenario simulation — MVP (basic), P1 (advanced)

- FR-10.1 (MVP) Baseline from the user's data: average monthly income and expenses over the last 3 complete months (transfers excluded) and current total savings in AED; editable by the user.
- FR-10.2 (MVP) Apply changes: income change, expense change (overall or per category), new recurring commitment (e.g. car loan for N months), one-off income or expense.
- FR-10.3 (MVP) Monthly projection over 1–36 months comparing baseline vs scenario: income, expenses, net savings, cumulative projected savings, and the first month savings would go negative.
- FR-10.4 (MVP) Calculations are deterministic (same inputs → same outputs) and performed by tested code, not AI.
- FR-10.5 (P1) Save and name scenarios; daily granularity on top of the cash-flow forecast; INR/AED rate change scenarios.

### 4.11 Conversational AI financial assistant — P2

- FR-11.1 Chat interface for natural-language questions (*"How much did I spend on dining in March vs February?"*).
- FR-11.2 All numbers in answers come from deterministic backend tools (tool calling) — the model never computes totals itself.
- FR-11.3 Answers cite the data used (period, categories, accounts).
- FR-11.4 The assistant is read-only; any suggested change (e.g. create budget) requires explicit user confirmation in the UI.
- FR-11.5 Clear disclaimer: informational, not regulated financial advice.

## 5. Non-functional requirements

| Area | Requirement |
|---|---|
| Correctness | Money stored as fixed-point decimals (never floats); every converted amount reproducible from its stored rate. |
| Determinism | All financial calculations are pure functions with unit tests; no AI involvement in any figure. |
| Security & privacy | See [SECURITY.md](SECURITY.md). Strict per-user data isolation; data minimisation for AI calls. |
| Performance | p95 < 300 ms for CRUD/list endpoints at 10k transactions per user; dashboard < 1 s. Receipt extraction < 20 s. |
| Portability | Cloud-agnostic: containers + environment configuration, no provider-specific services. |
| Availability | Single-region deployment acceptable for early stages; daily DB backups. |
| Test & demo data | Synthetic data only in development, tests and demonstrations. |
| User experience | Modern, premium SaaS-style UI: responsive (375–1440 px), light/dark themes, loading/empty states, clear labelling of illustrative rates and AI suggestions. English first, layout ready for Arabic/RTL later. |
| Accessibility | WCAG 2.1 AA for core flows (shadcn/ui on Radix primitives helps). |
| Observability | Structured JSON logs with request IDs; no secrets or full statement contents in logs. |
| Maintainability | Typed code (mypy/TypeScript strict), automated tests in CI, documented API (OpenAPI). |
| AI cost control | Per-user rate limits and token accounting for AI features. |

## 6. Success metrics

- Time to log a transaction: < 15 s manual, < 30 s via receipt (incl. review).
- Receipt extraction: ≥ 90% of totals correct without user edits on a test set of UAE receipts.
- Import: 0 silent duplicates on overlapping imports (verified by automated tests).
- Monthly active users who set at least one budget.

## 7. Assumptions

1. One user owns their data; household sharing comes in a later release.
2. The reporting currency defaults to AED and cannot be changed once transactions exist (MVP simplification); original amounts, currencies and rates are kept so this can be lifted later.
3. UAE hosting is not required for the MVP; regional hosting and data residency are evaluated before production.
4. OpenAI API is the only AI provider; it is accessed only from the backend.

## 8. Decisions and open questions

| Topic | Decision |
|---|---|
| Architecture | Modular monolith approved |
| Hosting | UAE hosting not mandatory for the MVP; stay cloud-agnostic and deployment-ready; evaluate regional hosting/data residency before production |
| Exchange rates | Seeded rates labelled illustrative for the MVP; provider-independent exchange-rate service; store the rate used for every conversion |
| Bank imports | Generic CSV first; extensible adapters for Emirates NBD, ADCB, HDFC, SBI later |
| Authentication | Email/password + JWT (access + refresh), secure hashing, token expiry, strict user-level isolation; no UAE PASS or managed auth now |
| Households | Future release (membership, roles, shared data); requires planned schema migrations; nothing implemented in the MVP |
| Frontend libraries | React Router, TanStack Query, react-hook-form and Zod approved |
| Reporting currency | AED by default; fixed once transactions exist in the MVP; originals preserved for future alternatives |
| Scenario simulator | Basic version included in the MVP |
| MVP priority | Auth, accounts, transactions, dashboard, budgets, what-if simulator; AI receipt scanning deferrable |

**Still open (not blocking the MVP)**

1. Live FX rate provider and licence.
2. Production hosting provider and region.
3. Scope of household sharing (shared accounts only, or also shared budgets and categories).
