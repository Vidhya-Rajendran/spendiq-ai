# SpendIQ — REST API Specification

| | |
|---|---|
| Status | Proposed |
| Base URL | `/api/v1` |
| Source of truth | Once implemented, the FastAPI-generated OpenAPI schema (`/api/v1/openapi.json`) supersedes this document |
| Related | [Database design](DATABASE_DESIGN.md) · [Security](SECURITY.md) |

## 1. Conventions

| Topic | Convention |
|---|---|
| Format | JSON (`application/json`); uploads use `multipart/form-data` |
| Auth | `Authorization: Bearer <access_token>` on all endpoints except register, login, refresh, logout and health. Refresh and logout use the refresh cookie and require `X-Requested-With: spendiq` and a matching `Origin` (CSRF protection) |
| Money | Decimal **strings** with a currency: `{"amount": "1250.50", "currency": "AED"}`; at most the currency's minor units (2 decimals) on input, otherwise `422`. Rates (up to 10 decimals) and percentages (2 decimals) are also strings |
| Reporting currency | Aggregates are in the user's reporting currency (default AED) and always include `currency` |
| Transfers | Excluded from all income, expense, budget, analytics and scenario figures |
| Dates | `occurred_on`: `YYYY-MM-DD`; timestamps: ISO 8601 UTC (`2026-12-05T08:00:00Z`); months: `YYYY-MM` |
| IDs | UUID strings |
| Pagination | Cursor-based for transactions (`?limit=50&cursor=...` → `next_cursor`); `limit` max 200. Small collections return full lists. |
| Filtering / sorting | Query parameters; sorting via `sort=-occurred_on` |
| Concurrency | Mutable financial resources return `version`; `PATCH` must send it; mismatch → `409` |
| Errors | RFC 9457 problem details (below) |
| Versioning | URL prefix `/api/v1`; breaking changes → `/api/v2` |
| Rate limits | Auth and AI endpoints are rate-limited; `429` with `Retry-After` |

### Error format

```json
{
  "type": "https://spendiq.app/errors/validation",
  "title": "Validation failed",
  "status": 422,
  "detail": "amount must be greater than 0",
  "instance": "/api/v1/transactions",
  "request_id": "b1f3…",
  "errors": [{"field": "amount", "message": "must be greater than 0"}]
}
```

| Status | Meaning |
|---|---|
| 400 | Malformed request |
| 401 | Missing/invalid/expired token |
| 403 | Authenticated but not allowed |
| 404 | Not found **or not owned by caller** (never reveal other users' resources) |
| 409 | Version conflict, duplicate resource, invalid state transition |
| 413 / 415 | Upload too large / unsupported type |
| 422 | Validation error |
| 429 | Rate limited |
| 502 / 504 | AI provider error / timeout |

## 2. Endpoint overview

Phase: **MVP**, **P1**, **P2**.

### Health

| Method | Path | Description | Phase |
|---|---|---|---|
| GET | `/health` | Liveness | MVP |
| GET | `/health/ready` | Readiness (DB reachable) | MVP |

### Auth & profile

| Method | Path | Description | Phase |
|---|---|---|---|
| POST | `/auth/register` | Create user; returns access token, sets refresh cookie | MVP |
| POST | `/auth/login` | Email + password → access token + refresh cookie | MVP |
| POST | `/auth/refresh` | Rotate refresh cookie, return new access token | MVP |
| POST | `/auth/logout` | Revoke current refresh token | MVP |
| GET | `/me` | Current user profile | MVP |
| PATCH | `/me` | Update name, time zone; reporting currency only while the user has no transactions | MVP |
| POST | `/me/password` | Change password (revokes other sessions) | P1 |
| GET | `/me/export` | Download all personal data (JSON/CSV zip) | P1 |
| DELETE | `/me` | Delete account (requires password) | P1 |

### Reference data & FX

| Method | Path | Description | Phase |
|---|---|---|---|
| GET | `/currencies` | Supported currencies | MVP |
| GET | `/fx/rates?base=USD&quote=AED&date=2026-12-01` | Effective rate for a date, with `rate_date`, `source`, `is_illustrative` | MVP |
| GET | `/fx/convert?amount=100&from=INR&to=AED&date=...` | Convert an amount (same fields + converted amount) | MVP |

There is no endpoint for writing global rates: rates are loaded only by `ExchangeRateProvider` implementations (MVP: the illustrative seed command). Users can still enter a manual rate on an individual transaction.

### Accounts

| Method | Path | Description | Phase |
|---|---|---|---|
| GET | `/accounts` | List accounts with current balance (native + base currency) | MVP |
| POST | `/accounts` | Create | MVP |
| GET | `/accounts/{id}` | Get | MVP |
| PATCH | `/accounts/{id}` | Update (currency immutable once used) | MVP |
| DELETE | `/accounts/{id}` | Archive (hard delete only if no transactions) | MVP |
| POST | `/accounts/{id}/reconcile` | Compare computed balance with a statement balance at a date | P1 |

### Categories

| Method | Path | Description | Phase |
|---|---|---|---|
| GET | `/categories` | System + user categories (tree) | MVP |
| POST | `/categories` | Create user category | MVP |
| PATCH | `/categories/{id}` | Rename/recolour/archive (user categories only) | MVP |
| DELETE | `/categories/{id}` | Delete if unused, otherwise archive | MVP |

### Transactions

| Method | Path | Description | Phase |
|---|---|---|---|
| GET | `/transactions` | List with filters: `from`, `to`, `account_id`, `category_id`, `type`, `min_amount`, `max_amount`, `q`, `source` | MVP |
| POST | `/transactions` | Create income/expense | MVP |
| GET | `/transactions/{id}` | Get (includes attached receipt, audit summary) | MVP |
| PATCH | `/transactions/{id}` | Update (requires `version`); transfer legs → `409`, use `/transfers` | MVP |
| DELETE | `/transactions/{id}` | Soft delete; transfer legs → `409`, use `/transfers` | MVP |
| POST | `/transfers` | Create both legs of a transfer | MVP |
| PATCH / DELETE | `/transfers/{transfer_group_id}` | Update/delete both legs atomically | MVP |

### Budgets

| Method | Path | Description | Phase |
|---|---|---|---|
| GET | `/budgets?month=2026-12` | Budgets for a month with spent/remaining/status | MVP |
| PUT | `/budgets` | Upsert budgets for a month (bulk) | MVP |
| DELETE | `/budgets/{id}` | Remove a budget line | MVP |
| POST | `/budgets/copy` | Copy budgets from one month to another | MVP |

### Analytics (dashboard)

| Method | Path | Description | Phase |
|---|---|---|---|
| GET | `/analytics/summary?month=2026-12` | Income, expenses, net, savings rate, vs previous month | MVP |
| GET | `/analytics/spending-by-category?from=&to=` | Totals per category (base currency) | MVP |
| GET | `/analytics/trend?months=12` | Monthly income/expense series | MVP |
| GET | `/analytics/currency-exposure` | Balances grouped by currency | P1 |

### Documents & receipts (MVP stretch)

| Method | Path | Description | Phase |
|---|---|---|---|
| POST | `/receipts` | Upload receipt (`multipart`, field `file`); starts extraction → `202` | MVP |
| GET | `/receipts` | List receipts and statuses | MVP |
| GET | `/receipts/{id}` | Status + extraction result | MVP |
| POST | `/receipts/{id}/confirm` | Create transaction from (edited) extraction | MVP |
| POST | `/receipts/{id}/retry` | Retry failed/stuck extraction | MVP |
| DELETE | `/receipts/{id}` | Discard receipt and file (if not confirmed) | MVP |
| GET | `/documents/{id}/content` | Stream the file (owner only; fetched with the bearer token and displayed via a blob URL) | MVP stretch |

### Statement imports — P1

| Method | Path | Description |
|---|---|---|
| POST | `/imports` | Upload statement for an account (`multipart`: `file`, `account_id`, optional `adapter`; auto-detected if omitted) |
| GET | `/imports` / `/imports/{id}` | List / get batch with counts and status |
| PUT | `/imports/{id}/mapping` | Set column mapping; re-parses rows |
| GET | `/imports/{id}/rows?match_status=` | Staged rows with duplicate status and suggested category |
| PATCH | `/imports/{id}/rows/{row_id}` | Change decision (`import`/`skip`/`merge`), category, description |
| POST | `/imports/{id}/commit` | Atomically create transactions for accepted rows (idempotent) |
| POST | `/imports/{id}/cancel` | Cancel batch |
| GET | `/imports/adapters` | Available statement adapters (`generic_csv` first; Emirates NBD, ADCB, HDFC, SBI added in Phase 7) |

### Reconciliation — P1

| Method | Path | Description |
|---|---|---|
| GET | `/reconciliation/duplicates?status=open` | Duplicate candidates with score and reasons |
| POST | `/reconciliation/duplicates/scan` | Re-scan a date range for duplicates |
| POST | `/reconciliation/duplicates/{id}/resolve` | `{"action": "merge" \| "keep_both" \| "dismiss", "keep": "<transaction_id>"}` |

### Forecasting & scenarios

| Method | Path | Description | Phase |
|---|---|---|---|
| GET | `/scenarios/baseline` | Baseline derived from the last 3 complete months (transfers excluded) and current savings | MVP |
| POST | `/scenarios/simulate` | Stateless monthly projection: baseline vs scenario | MVP |
| GET | `/forecast/cash-flow?horizon_days=90&account_ids=` | Daily projected balance with confidence band, low-balance warnings | P1 |
| GET | `/forecast/recurring` | Detected recurring series | P1 |
| PATCH | `/forecast/recurring/{id}` | Confirm/ignore a detected series | P1 |
| GET / POST | `/scenarios` | List / save scenarios | P1 |
| GET / PATCH / DELETE | `/scenarios/{id}` | Manage saved scenario | P1 |

### Assistant — P2

| Method | Path | Description |
|---|---|---|
| GET / POST | `/assistant/conversations` | List / start conversation |
| GET / DELETE | `/assistant/conversations/{id}` | Get messages / delete conversation |
| POST | `/assistant/conversations/{id}/messages` | Send message; response streamed via Server-Sent Events (`text/event-stream`) |

## 3. Key payloads

### POST `/auth/register`

```json
// request
{"email": "aisha@example.com", "password": "correct horse battery staple", "full_name": "Aisha Khan", "base_currency": "AED", "timezone": "Asia/Dubai"}
// 201 response (refresh token set as HttpOnly cookie)
{"access_token": "eyJ…", "token_type": "bearer", "expires_in": 900,
 "user": {"id": "…", "email": "aisha@example.com", "full_name": "Aisha Khan", "base_currency": "AED", "timezone": "Asia/Dubai"}}
```

### POST `/transactions`

```json
// request
{"account_id": "…", "type": "expense", "amount": "245.75", "currency": "AED",
 "occurred_on": "2026-12-03", "category_id": "…", "merchant": "Carrefour",
 "description": "Weekly groceries", "notes": null}
// 201 response
{"id": "…", "account_id": "…", "type": "expense", "amount": "245.75", "currency": "AED",
 "fx_rate": "1.0000000000", "fx_rate_source": "same_currency", "fx_rate_id": null,
 "fx_rate_date": null, "is_illustrative": false,
 "base_amount": "245.75", "base_currency": "AED",
 "occurred_on": "2026-12-03", "category_id": "…", "merchant": "Carrefour",
 "description": "Weekly groceries", "vat_amount": null, "source": "manual",
 "version": 1, "created_at": "2026-12-05T08:00:00Z", "updated_at": "2026-12-05T08:00:00Z"}
```

Optional `fx_rate` in the request overrides the table rate (`fx_rate_source: "manual"`).

The same request for an INR account stores the rate used (illustrative example values):

```json
{"amount": "1000.00", "currency": "INR",
 "fx_rate": "0.0440000000", "fx_rate_source": "rate_table", "fx_rate_id": "…",
 "fx_rate_date": "2026-12-03", "is_illustrative": true,
 "base_amount": "44.00", "base_currency": "AED"}
```

### POST `/transfers` (AED → INR remittance)

```json
{"from_account_id": "…aed-account…", "to_account_id": "…inr-account…",
 "from_amount": "5000.00", "to_amount": "113500.00",
 "occurred_on": "2026-12-01", "description": "Remittance to family",
 "fee": {"amount": "22.00", "category_id": "…bank fees…"}}
```

Response returns both legs, the shared `transfer_group_id`, and the effective rate (`to_amount / from_amount`). An optional fee is recorded as a separate expense on the source account. Both legs and the fee are written in one DB transaction; if any part fails, nothing is saved.

### GET `/budgets?month=2026-12`

```json
{"month": "2026-12", "currency": "AED",
 "overall": {"id": "…", "amount": "9000.00", "spent": "6120.40", "remaining": "2879.60", "status": "on_track"},
 "items": [
   {"id": "…", "category": {"id": "…", "name": "Dining"}, "amount": "800.00",
    "spent": "690.00", "remaining": "110.00", "percent_used": "86.25", "status": "at_risk"}
 ]}
```

`status`: `on_track` (< 80%), `at_risk` (80–100%), `over` (> 100%).

### GET `/analytics/summary?month=2026-12`

```json
{"month": "2026-12", "currency": "AED",
 "income": "18000.00", "expenses": "11240.30", "net": "6759.70", "savings_rate": "37.55",
 "previous_month": {"income": "18000.00", "expenses": "12010.00", "net": "5990.00"}}
```

### Receipt flow

```
POST /receipts            → 202 {"id": "…", "status": "processing"}
GET  /receipts/{id}       → 200 {"id": "…", "status": "extracted", "document_id": "…",
                                 "extraction": {
                                   "merchant": "LuLu Hypermarket", "merchant_trn": "100xxxxxxxxxxxx",
                                   "occurred_on": "2026-12-02", "currency": "AED",
                                   "total": "157.50", "vat_amount": "7.50",
                                   "suggested_category_id": "…groceries…",
                                   "line_items": [{"description": "Basmati rice 5kg", "amount": "45.00"}],
                                   "confidence": {"total": 0.97, "occurred_on": 0.92, "merchant": 0.88}}}
POST /receipts/{id}/confirm  body: {"account_id": "…", "amount": "157.50", "currency": "AED",
                                    "occurred_on": "2026-12-02", "category_id": "…", "merchant": "LuLu Hypermarket",
                                    "vat_amount": "7.50"}
                          → 201 transaction (source: "receipt")
```

Uploading a file already uploaded by the same user returns `409` with the existing receipt ID.

### POST `/scenarios/simulate` — MVP

All values in the reporting currency (AED). `baseline` is optional; when omitted, the server uses `GET /scenarios/baseline`. Percentages apply to the baseline value (no compounding).

```json
// request
{"months": 12, "start_month": "2027-01",
 "baseline": {"monthly_income": "18000.00", "monthly_expenses": "12000.00", "starting_savings": "10000.00"},
 "adjustments": [
   {"kind": "recurring_commitment", "label": "Car loan", "amount": "1800.00", "start_month": "2027-01", "months": 12},
   {"kind": "income_change", "percent": "10", "start_month": "2027-04"},
   {"kind": "expense_change", "amount": "-300.00", "category_id": "…dining…", "start_month": "2027-01"},
   {"kind": "one_off", "direction": "expense", "label": "Annual flight home", "amount": "3500.00", "month": "2027-07"}
 ]}
// response
{"currency": "AED", "months": 12,
 "baseline": {"total_net_savings": "72000.00", "ending_savings": "82000.00", "average_savings_rate": "33.33"},
 "scenario": {"total_net_savings": "…", "ending_savings": "…", "average_savings_rate": "…", "first_negative_month": null},
 "difference": {"ending_savings": "…"},
 "series": [{"month": "2027-01",
             "baseline": {"income": "18000.00", "expenses": "12000.00", "net": "6000.00", "cumulative": "16000.00"},
             "scenario": {"income": "18000.00", "expenses": "13500.00", "net": "4500.00", "cumulative": "14500.00"}}]}
```

Validation: `months` 1–36; amounts are positive except `expense_change`/`income_change.amount`, which may be negative; `percent` between −100 and 1000; at most 20 adjustments.

## 4. Assistant tool contracts — P2

Tools exposed to the model via OpenAI tool calling. The backend injects `user_id`; the model can never choose it.

| Tool | Parameters | Backed by |
|---|---|---|
| `get_spending_summary` | `from`, `to`, `group_by` (`category`/`merchant`/`month`), `category_ids?` | `analytics` service |
| `list_transactions` | `from`, `to`, `category_ids?`, `q?`, `limit ≤ 50` | `transactions` service |
| `get_budget_status` | `month` | `budgets` service |
| `get_account_balances` | — | `accounts` service |
| `forecast_cash_flow` | `horizon_days ≤ 365` | `forecasting` service |
| `simulate_scenario` | `adjustments[]`, `months` | `scenarios` service |
| `convert_currency` | `amount`, `from`, `to`, `date?` | `fx` service |

All tools are read-only. Suggested writes (e.g. "create a Dining budget of AED 700") are returned as a structured `proposed_action` that the UI asks the user to confirm and then calls the normal REST endpoint.
