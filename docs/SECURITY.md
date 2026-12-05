# SpendIQ — Security, Privacy and Financial Data Integrity

| | |
|---|---|
| Status | Proposed baseline |
| Related | [Architecture](ARCHITECTURE.md) · [Database design](DATABASE_DESIGN.md) |

SpendIQ stores personal financial data: transactions, balances, receipts and bank statements. A breach or silent data corruption would directly harm users. This document is the security baseline every feature must meet.

## 1. Assets and threats

| Asset | Main threats |
|---|---|
| User credentials and sessions | Credential stuffing, token theft (XSS), session fixation |
| Transactions, balances, budgets | Cross-user access (IDOR), tampering, silent corruption |
| Receipts and statements (files) | Malicious uploads, unauthorised download, PII in files (names, card digits) |
| AI interactions | Prompt injection via receipt/statement text, data leakage to the provider, cost abuse |
| Secrets (DB, OpenAI key, JWT key) | Leakage via repository, logs, CI |

## 2. Authentication and session management

- Passwords hashed with **Argon2id** (`argon2-cffi`); minimum 12 characters; checked against a common-password list.
- Access tokens: JWT, 15-minute lifetime, signed with a server secret (HS256 for a single service; switch to asymmetric keys if more services verify tokens). Claims: `sub` (user ID), `exp`, `iat`, `jti`. Kept in memory in the SPA, not in `localStorage`.
- Refresh tokens: opaque random 256-bit values, stored as SHA-256 hashes, 14-day lifetime, `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` cookie, rotated on each use; reuse of a rotated token revokes the whole token family.
- CSRF: refresh/logout endpoints accept only `SameSite=Strict` cookies **and** require a custom header (`X-Requested-With`), which cross-site forms cannot send. All other endpoints use bearer tokens, so they are not CSRF-prone.
- Login: generic error messages (no user enumeration), rate limiting per IP and per account, and a temporary lockout with exponential back-off after repeated failures.
- Password change and account deletion require the current password and revoke other sessions.
- P1+: optional TOTP-based MFA.

## 3. Authorisation and data isolation

- Single rule: **a user can only access rows where `user_id` equals their token's `sub`.**
- `user_id` always comes from the token, never from the request body or query string.
- Every service query filters by `user_id`; referenced IDs (account, category, budget, receipt) are verified to belong to the same user before use.
- A resource owned by someone else returns `404`, not `403`, to avoid confirming it exists.
- Mandatory integration tests: for each endpoint, user B cannot read, update, delete or reference user A's resources.
- Defence in depth (P1 candidate): PostgreSQL Row-Level Security policies keyed on a per-request `app.user_id` setting.

## 4. Input handling and file uploads

- All input validated by Pydantic schemas (types, lengths, enums, `amount > 0`, supported currencies).
- SQL only through SQLAlchemy with bound parameters; no string-built SQL.
- Uploads: allow-list JPEG, PNG, PDF (P1: CSV; P2: XLSX); max 10 MB; type detected from file content (magic bytes), not filename or client `Content-Type`; stored under random keys outside any web root; never executed or rendered as HTML; served with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
- Images re-encoded / EXIF stripped before storage (removes GPS location).
- CSV parsing: size and row-count limits; CSV **exports** escape cells starting with `=`, `+`, `-`, `@` to prevent formula injection.
- Frontend: React escapes output by default; no `dangerouslySetInnerHTML`; AI-generated text rendered as plain text/sanitised Markdown.

## 5. Transport, headers and browser security

- HTTPS only in all non-local environments; HSTS.
- Strict CORS: only the web app origin, credentials allowed only for that origin.
- Security headers: `Content-Security-Policy` (no inline scripts), `X-Content-Type-Options`, `Referrer-Policy: same-origin`, `frame-ancestors 'none'`.

## 6. Secrets management

- Configuration through environment variables (`pydantic-settings`); `.env` files are git-ignored, `.env.example` contains placeholders only.
- CI secrets in GitHub Actions encrypted secrets; production secrets in the hosting platform's secret manager.
- The OpenAI API key is used only by the backend.
- GitHub secret scanning and push protection enabled on the repository.

## 7. AI-specific controls

| Risk | Control |
|---|---|
| Sending unnecessary personal data to OpenAI | Data minimisation: receipts send the image only; statement features send only date/description/amount samples; account numbers, IBANs and card numbers are redacted by regex before any call; no names/emails in prompts. |
| Provider data use | Use the OpenAI API (whose data-usage policy at the time of writing excludes API data from training by default — verify and document before launch); disclose AI processing in the privacy notice. |
| Prompt injection (text on a receipt or statement saying "ignore instructions…") | Outputs constrained by structured-output schemas and re-validated by Pydantic; extracted values are only suggestions shown to the user; the assistant's tools are read-only and server-scoped to the current user, so a manipulated model cannot read other users' data or write anything. |
| Hallucinated numbers | All figures come from deterministic tools; the model formats and explains. Totals shown in the UI come from the API, not the model's text. |
| Cost abuse / denial of wallet | Per-user rate limits and daily token budgets for AI endpoints; max tokens and timeouts on every call. |
| Over-reliance | Disclaimer that the assistant provides information, not regulated financial advice. |

## 8. Privacy

SpendIQ processes personal data of UAE residents. The UAE Federal Decree-Law No. 45 of 2021 on the Protection of Personal Data (PDPL) and, where users are in the EU, GDPR principles are used as the design baseline; **formal legal review is required before launch**, including whether a free-zone regime (e.g. DIFC, ADGM) applies to the operating entity.

Design principles:

- **Data minimisation** — no account numbers, IBANs, Emirates ID or card numbers are stored; only what features need.
- **Purpose limitation** — data used only to provide the service; no selling or advertising use.
- **Transparency** — privacy notice describing data processed, AI providers used (sub-processors) and retention.
- **User rights** — self-service data export (`GET /me/export`) and account deletion (`DELETE /me`) in P1.
- **Retention** — soft-deleted transactions purged after 30 days; deleted accounts purged within 30 days; assistant conversations purged after 90 days by default; backups expire on rotation (e.g. 30 days).
- **Data residency** — hosting region is an open decision (PRD §8); the architecture does not depend on a specific provider.
- **Logging** — logs contain IDs, not transaction descriptions, file contents, tokens, passwords or full emails.

## 9. Financial data integrity

| Principle | Implementation |
|---|---|
| Exact arithmetic | `Decimal` in Python, `NUMERIC` in PostgreSQL, decimal strings in JSON; floats are banned for money (lint rule + code review). |
| Defined rounding | `ROUND_HALF_EVEN` to currency minor units, in one module (`core/money.py`) with exhaustive unit tests. |
| Reproducible conversion | Each transaction stores original amount, currency, FX rate, rate source and base amount; historical reports do not change when rates are updated. |
| Atomicity | Transfers, receipt confirmation, import commits and duplicate merges run in a single DB transaction. |
| No lost updates | Optimistic locking with `version`; conflicting edits return `409`. |
| No silent duplicates | Content hash for uploads; transaction fingerprints for imports; fuzzy candidates require user resolution. |
| No silent deletion | Soft delete for financial records; the system never deletes or merges automatically. |
| Auditability | Append-only `audit_events` with before/after values for every financial change, written in the same DB transaction. |
| Constraints in the DB | `CHECK (amount > 0)`, FK integrity, currency FKs, uniqueness constraints — the database rejects invalid states even if application code has a bug. |
| Derived, not stored, balances | Balances computed from opening balance + transactions, so they cannot drift. |
| Reconciliation | (P1) Compare computed balance against bank statement closing balance and surface differences. |

## 10. Infrastructure and supply chain

- Containers run as a non-root user with minimal base images; pinned dependency versions with lock files.
- Dependabot for Python, npm and GitHub Actions; `pip-audit` and `npm audit` in CI; Actions pinned to commit SHAs.
- Database: application role without superuser rights; encrypted at rest and in transit on the managed provider; daily automated backups with tested restores.
- Branch protection on `main`: PR review and passing CI required.

## 11. Logging, monitoring and incident response

- Structured logs with request IDs; security events (login failures, token reuse, rate limits, authorisation failures) logged and counted.
- Alerts on spikes in auth failures and AI usage.
- Incident response: revoke tokens (bump signing key / revoke refresh families), rotate secrets, notify affected users and regulators as required by applicable law.

## 12. Security checklist for every PR

- [ ] New endpoints require authentication and scope all queries by `user_id`.
- [ ] Cross-user access tests added.
- [ ] Money handled as `Decimal` / `NUMERIC`; no floats.
- [ ] Multi-row financial changes are atomic and audited.
- [ ] No secrets, tokens or personal data in code, logs or fixtures.
- [ ] AI calls send only minimal, redacted data and validate outputs.
- [ ] Uploads validated by content type and size.
