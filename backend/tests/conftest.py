"""Pytest configuration and shared fixtures for BriefReady backend tests."""

from __future__ import annotations

import os
from pathlib import Path
import pytest

from app.config import get_settings
from app.db import init_db


@pytest.fixture()
def test_db_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Configure an isolated temporary SQLite database and MOCK_AI=true for API tests."""
    db_file = tmp_path / "test_briefready.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("MOCK_AI", "true")
    monkeypatch.setenv("GROQ_API_KEY", "gsk_test_dummy")
    get_settings.cache_clear()
    init_db(f"sqlite:///{db_file.as_posix()}")
    yield db_file
    get_settings.cache_clear()
