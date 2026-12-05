from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

from app.core.config import Settings

pytestmark = pytest.mark.integration

API_DIR = Path(__file__).resolve().parents[2]


def test_readiness_reports_database_ok(client: TestClient, settings: Settings) -> None:
    response = client.get("/api/v1/health/ready")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "database": "ok",
        "version": settings.app_version,
        "environment": "test",
    }


def test_migrations_upgrade_and_downgrade(settings: Settings) -> None:
    config = Config(str(API_DIR / "alembic.ini"))
    config.set_main_option("sqlalchemy.url", settings.database_url.replace("%", "%%"))
    config.attributes["configure_logger"] = False

    command.upgrade(config, "head")
    command.downgrade(config, "base")
    command.upgrade(config, "head")
