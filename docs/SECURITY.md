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
- Refresh tokens: opaque random 256-bit values, stored as SHA-256 hashes, 14-day lifetime, `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` cookie, rotated on each use; reuse of a rotated token revokes the whole token family. The SPA performs refreshes single-flight (one at a time, shared across tabs) so legitimate concurrent refreshes do not trigger reuse detection.
- Cookie name `__Secure-spendiq_rt`, host-only (no `Domain` attribute), sent only over HTTPS. `localhost` counts as a secure context in development.
- **Same-site deployment** (required): one origin through a reverse proxy by default, or sibling subdomains of one registrable domain. Separate registrable domains or Public Suffix List platform domains are not supported. See [ARCHITECTURE.md §4.3](ARCHITECTURE.md#43-authentication-and-authorisation). Development uses the Vite `/api` proxy.
- CSRF: the only cookie-authenticated endpoints are `/auth/refresh` and `/auth/logout`. They require (1) the `SameSite=Strict` cookie, (2) a custom `X-Requested-With: spendiq` header, which cross-site forms cannot send, and (3) an `Origin` header matching the configured app origin; otherwise `403`. All other endpoints authenticate with the bearer access token, which is held only in memory, so they cannot be triggered cross-site.
- Refresh token rotation: every refresh issues a new token and marks the old one used, in one DB transaction. Presenting a used or revoked token revokes the whole family and forces a new login. Logout revokes the current family.
- Login: generic error messages, rate limiting per IP and per account, and progressive delays after repeated failures (not a hard lockout, which would let an attacker lock users out). MVP limits are in-process (single API instance); they move to a shared store when the API is scaled out.
- Registration with an existing email reveals that the email is registered (accepted for the MVP, mitigated by rate limiting); email verification flows can remove this later.
- Password change and account deletion require the current password and revoke other sessions.
- P1+: optional TOTP-based MFA.

## 3. Authorisation and data isolation

- Single rule: **a user can only access rows where `user_id` equals their token's `sub`.**
- `user_id` always comes from the token, never from the request body or query string.
- Enforced in **one place**: the access-scope component (`scope.owned(Model)`, `scope.get_owned_or_404(Model, id)`). Services never hand-write ownership filters; referenced IDs (account, category, budget, receipt) are resolved through the scope before use.
- Household sharing (future) will need schema migrations and role-based, per-action permission checks inside the access scope, not just a different filter; see [ARCHITECTURE.md §4.4](ARCHITECTURE.md#44-household-ready-ownership-not-implemented-in-mvp). Cross-user and cross-household isolation tests will be extended accordingly.
- A resource owned by someone else returns `404`, not `403`, to avoid confirming it exists.
- Mandatory integration tests: for each endpoint, user B cannot read, update, delete or reference user A's resources.
- Defence in depth (post-MVP, optional): PostgreSQL Row-Level Security policies keyed on a per-request `app.user_id` setting.

## 4. Input handling and file uploads

- All input validated by Pydantic schemas (types, lengths, enums, `amount > 0`, supported currencies).
- SQL only through SQLAlchemy with bound parameters; no string-built SQL.
- Uploads: allow-list JPEG, PNG, PDF (P1: CSV; P2: XLSX); max 10 MB; type detected from file content (magic bytes), not filename or client `Content-Type`; stored under random keys outside any web root; never executed or rendered as HTML; served with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
- Images re-encoded / EXIF stripped before storage (removes GPS location).
- CSV parsing: size and row-count limits; CSV **exports** escape cells starting with `=`, `+`, `-`, `@` to prevent formula injection.
- Frontend: React escapes output by default; no `dangerouslySetInnerHTML`; AI-generated text rendered as plain text/sanitised Markdown.

## 5. Transport, headers and browser security

- HTTPS only in all non-local environments; HSTS.
- CORS: none needed for the default single-origin deployment; with sibling subdomains, only the web app origin is allowed, with credentials.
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
| Invented transaction values | Structured-output fields are nullable and the prompt requires `null` for unreadable values; code cross-checks totals; AI output is only a suggestion until the user confirms; imports never take dates/amounts from AI. |
| Hallucinated numbers | All figures come from deterministic `app/finance` functions via tools; the model formats and explains. Assistant answers are checked so every number appears in that turn's tool results. Totals in the UI come from the API, not the model's text. |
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
- **Data residency** — UAE hosting is not required for the MVP; the deployment stays cloud-agnostic, and regional hosting/data-residency requirements are evaluated before production.
- **Synthetic data only** — development, tests, screenshots and demos use generated data; real statements or receipts are never committed or shared with the team.
- **Logging** — logs contain IDs, not transaction descriptions, file contents, tokens, passwords or full emails.

## 9. Financial data integrity

| Principle | Implementation |
|---|---|
| Exact arithmetic | `Decimal` in Python, `NUMERIC` in PostgreSQL, decimal strings in JSON; floats are banned for money (lint rule + code review). |
| Deterministic calculations | All financial maths in the pure `app/finance` package (no DB, clock or AI access), unit-tested with hand-calculated values. |
| Transfers | Internal transfers are two linked legs, excluded from income, expense, budget, scenario and forecast figures. Created, edited and deleted atomically through one service; DB constraints (unique leg per direction, deferred pair check) reject half-written transfers. |
| Defined rounding and precision | `ROUND_HALF_EVEN` to currency minor units, only in `finance/money.py`; amounts entered with at most minor-unit precision, rates up to 10 decimals, one rounding step per conversion; rules in [ARCHITECTURE.md §4.1](ARCHITECTURE.md#41-money-and-currency). Exhaustive unit tests. |
| Reproducible conversion | Each transaction stores original amount, currency, the rate used (value, rate row, rate date, source) and base amount; rate rows are append-only and cannot be deleted while referenced, so historical reports never change and other reporting currencies can be derived later. Illustrative rates are labelled as such. |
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

- [ ] New endpoints require authentication and access data only through the access scope.
- [ ] Cross-user access tests added.
- [ ] Money handled as `Decimal` / `NUMERIC`; no floats; calculations live in `app/finance` with unit tests.
- [ ] Transfers excluded from any new income/expense figure.
- [ ] Only synthetic data in fixtures, seeds and screenshots.
- [ ] Multi-row financial changes are atomic and audited.
- [ ] No secrets, tokens or personal data in code, logs or fixtures.
- [ ] AI calls send only minimal, redacted data and validate outputs.
- [ ] Uploads validated by content type and size.
