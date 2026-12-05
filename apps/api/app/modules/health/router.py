import logging

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from sqlalchemy import Engine
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings
from app.core.db import ping_database
from app.core.errors import problem_response
from app.modules.health.schemas import LivenessResponse, ReadinessResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/health", tags=["health"])


@router.get("", response_model=LivenessResponse, summary="Liveness")
def liveness() -> LivenessResponse:
    return LivenessResponse(status="ok")


@router.get(
    "/ready",
    response_model=ReadinessResponse,
    summary="Readiness (database reachable)",
    responses={503: {"description": "Database unavailable"}},
)
def readiness(request: Request) -> ReadinessResponse | JSONResponse:
    engine: Engine = request.app.state.engine
    settings: Settings = request.app.state.settings
    try:
        ping_database(engine)
    except SQLAlchemyError:
        logger.warning("readiness check failed: database unavailable")
        return problem_response(503, "Database unavailable.", database="unavailable")
    return ReadinessResponse(
        status="ok",
        database="ok",
        version=settings.app_version,
        environment=settings.environment,
    )
