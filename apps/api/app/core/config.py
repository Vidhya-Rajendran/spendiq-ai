from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

Environment = Literal["development", "test", "production"]


class Settings(BaseSettings):
    """Application settings, read from environment variables (12-factor)."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "SpendIQ API"
    app_version: str = "0.1.0"
    environment: Environment = "development"
    log_level: str = "INFO"
    database_url: str = Field(
        default="postgresql+psycopg://spendiq:spendiq_local_dev@localhost:5432/spendiq",
        description="SQLAlchemy URL for PostgreSQL (psycopg 3 driver).",
    )
    database_connect_timeout_seconds: int = 3
    cors_allowed_origins: list[str] = Field(
        default_factory=list,
        description="Only needed when the SPA is served from a sibling subdomain.",
    )

    @property
    def docs_enabled(self) -> bool:
        return self.environment != "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
