"""app.finance must stay pure: no web framework, database or AI imports."""

import ast
from pathlib import Path

FINANCE_DIR = Path(__file__).resolve().parents[2] / "app" / "finance"
BANNED_ROOTS = {"fastapi", "starlette", "sqlalchemy", "openai"}


def _imported_roots(source: str) -> set[str]:
    roots: set[str] = set()
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            roots.update(alias.name.split(".")[0] for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
            roots.add(node.module.split(".")[0])
    return roots


def test_finance_package_has_no_banned_imports() -> None:
    files = list(FINANCE_DIR.rglob("*.py"))
    assert files, "app/finance should exist"
    for path in files:
        banned = _imported_roots(path.read_text()) & BANNED_ROOTS
        assert not banned, f"{path.name} imports {sorted(banned)}"


def test_detector_catches_banned_imports() -> None:
    assert _imported_roots("from sqlalchemy.orm import Session\nimport openai") == {
        "sqlalchemy",
        "openai",
    }
