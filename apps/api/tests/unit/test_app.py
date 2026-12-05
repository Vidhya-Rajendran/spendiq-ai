from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_liveness_returns_ok(client: TestClient) -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_request_id_is_generated_and_echoed(client: TestClient) -> None:
    generated = client.get("/api/v1/health")
    echoed = client.get("/api/v1/health", headers={"X-Request-ID": "abc-123"})

    assert len(generated.headers["x-request-id"]) == 32
    assert echoed.headers["x-request-id"] == "abc-123"


def test_invalid_request_id_is_replaced(client: TestClient) -> None:
    response = client.get("/api/v1/health", headers={"X-Request-ID": "bad id\nwith spaces"})

    assert response.headers["x-request-id"] != "bad id\nwith spaces"


def test_unknown_route_returns_problem_details(client: TestClient) -> None:
    response = client.get("/api/v1/does-not-exist")

    assert response.status_code == 404
    assert response.headers["content-type"] == "application/problem+json"
    body = response.json()
    assert body["status"] == 404
    assert body["title"] == "Not Found"
    assert body["request_id"] == response.headers["x-request-id"]


def test_openapi_is_published_outside_production(client: TestClient) -> None:
    assert client.get("/api/v1/openapi.json").status_code == 200


def test_docs_are_disabled_in_production(settings: Settings) -> None:
    production = settings.model_copy(update={"environment": "production"})
    with TestClient(create_app(production)) as client:
        assert client.get("/api/v1/openapi.json").status_code == 404
        assert client.get("/api/v1/docs").status_code == 404


def test_readiness_returns_503_problem_when_database_unreachable(settings: Settings) -> None:
    unreachable = settings.model_copy(
        update={
            "database_url": "postgresql+psycopg://nobody:nothing@127.0.0.1:1/none",
            "database_connect_timeout_seconds": 1,
        }
    )
    with TestClient(create_app(unreachable)) as client:
        response = client.get("/api/v1/health/ready")

    assert response.status_code == 503
    assert response.headers["content-type"] == "application/problem+json"
    assert response.json()["database"] == "unavailable"
