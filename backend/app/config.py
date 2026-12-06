"""Application configuration loaded from environment variables and .env."""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from dotenv import load_dotenv
from pydantic import BaseModel


# Load .env from repo root or backend folder if present
_APP_DIR = Path(__file__).resolve().parent
_BACKEND_DIR = _APP_DIR.parent
_REPO_ROOT = _BACKEND_DIR.parent

for _env_candidate in (_REPO_ROOT / ".env", _BACKEND_DIR / ".env"):
    if _env_candidate.exists():
        load_dotenv(_env_candidate, override=False)


class Settings(BaseModel):
    """Runtime settings for BriefReady backend."""

    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    database_url: str = "sqlite:///./briefready.db"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    mock_ai: bool = False
    max_input_chars: int = 8000
    groq_timeout_seconds: float = 25.0
    groq_max_retries: int = 3


def _parse_bool(raw: str | None, default: bool = False) -> bool:
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _parse_origins(raw: str | None) -> list[str]:
    if not raw or not raw.strip():
        return ["http://localhost:5173", "http://127.0.0.1:5173"]
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached Settings instance (call cache_clear() in tests when changing env)."""
    return Settings(
        groq_api_key=os.getenv("GROQ_API_KEY", "").strip(),
        groq_model=os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip() or "openai/gpt-oss-120b",
        database_url=os.getenv("DATABASE_URL", "sqlite:///./briefready.db").strip() or "sqlite:///./briefready.db",
        cors_origins=_parse_origins(os.getenv("CORS_ORIGINS")),
        mock_ai=_parse_bool(os.getenv("MOCK_AI"), default=False),
    )
