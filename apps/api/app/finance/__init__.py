"""Pure, deterministic financial calculations.

Rules (see docs/ARCHITECTURE.md §3.2 and §4.1):
- Inputs and outputs are plain values (`Decimal`, dataclasses).
- No database, HTTP, clock or AI access.
- Never use `float` for money. Rounding happens only in `money.py` with ROUND_HALF_EVEN.
- Must not import FastAPI, SQLAlchemy or OpenAI (enforced by ruff `banned-api` and a unit test).

Financial modules are added from Phase 2 onwards.
"""
