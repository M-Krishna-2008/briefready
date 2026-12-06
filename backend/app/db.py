"""SQLite persistence layer for analyses and generated project briefs."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator, Optional

from .config import get_settings
from .schemas import AnalysisResult, Brief, BriefSection, HistoryItem, ReadinessScore


def _resolve_sqlite_path(database_url: str) -> str:
    """Convert sqlite:/// URL into a filesystem path for sqlite3.connect."""
    if database_url == ":memory:" or database_url == "sqlite:///:memory:":
        return ":memory:"
    if database_url.startswith("sqlite:///"):
        raw_path = database_url[len("sqlite:///"):]
        path = Path(raw_path)
        if not path.is_absolute():
            # Anchor relative paths to backend directory so working directory never splits DBs
            backend_dir = Path(__file__).resolve().parent.parent
            path = (backend_dir / path).resolve()
        path.parent.mkdir(parents=True, exist_ok=True)
        return str(path)
    return database_url


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_connection(database_url: Optional[str] = None) -> Iterator[sqlite3.Connection]:
    """Yield a configured sqlite3 connection with Row factory and foreign keys enabled."""
    db_url = database_url or get_settings().database_url
    db_path = _resolve_sqlite_path(db_url)
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(database_url: Optional[str] = None) -> None:
    """Create database tables if they do not yet exist."""
    with get_connection(database_url) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS analyses (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                original_text TEXT NOT NULL,
                analysis_json TEXT NOT NULL,
                readiness_json TEXT NOT NULL,
                rule_hints_json TEXT NOT NULL DEFAULT '[]',
                mock_used INTEGER NOT NULL DEFAULT 0,
                model_used TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS briefs (
                id TEXT PRIMARY KEY,
                analysis_id TEXT NOT NULL,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                sections_json TEXT NOT NULL,
                FOREIGN KEY (analysis_id) REFERENCES analyses(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses(created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_briefs_analysis_id ON briefs(analysis_id);
            """
        )


def save_analysis(
    analysis_id: str,
    created_at: str,
    original_text: str,
    analysis: AnalysisResult,
    readiness: ReadinessScore,
    rule_hints: list[str],
    mock_used: bool,
    model_used: str,
    database_url: Optional[str] = None,
) -> None:
    """Insert a new analysis record into SQLite."""
    with get_connection(database_url) as conn:
        conn.execute(
            """
            INSERT INTO analyses (
                id, created_at, updated_at, original_text,
                analysis_json, readiness_json, rule_hints_json,
                mock_used, model_used
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                analysis_id,
                created_at,
                created_at,
                original_text,
                analysis.model_dump_json(),
                readiness.model_dump_json(),
                json.dumps(rule_hints),
                1 if mock_used else 0,
                model_used,
            ),
        )


def get_analysis_record(analysis_id: str, database_url: Optional[str] = None) -> Optional[dict]:
    """Fetch an analysis record by ID and deserialize Pydantic models."""
    with get_connection(database_url) as conn:
        row = conn.execute(
            "SELECT * FROM analyses WHERE id = ?",
            (analysis_id,),
        ).fetchone()
    if row is None:
        return None
    return {
        "analysis_id": row["id"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "original_text": row["original_text"],
        "analysis": AnalysisResult.model_validate_json(row["analysis_json"]),
        "readiness": ReadinessScore.model_validate_json(row["readiness_json"]),
        "rule_hints": json.loads(row["rule_hints_json"]),
        "mock_used": bool(row["mock_used"]),
        "model_used": row["model_used"],
    }


def update_analysis_state(
    analysis_id: str,
    analysis: AnalysisResult,
    readiness: ReadinessScore,
    database_url: Optional[str] = None,
) -> None:
    """Persist updated findings/contradictions and recalculated readiness score."""
    with get_connection(database_url) as conn:
        conn.execute(
            """
            UPDATE analyses
            SET analysis_json = ?, readiness_json = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                analysis.model_dump_json(),
                readiness.model_dump_json(),
                utc_now_iso(),
                analysis_id,
            ),
        )


def save_brief(brief: Brief, database_url: Optional[str] = None) -> None:
    """Insert or replace a generated brief."""
    sections_payload = json.dumps([s.model_dump() for s in brief.sections])
    with get_connection(database_url) as conn:
        conn.execute(
            """
            INSERT INTO briefs (id, analysis_id, title, created_at, updated_at, sections_json)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                title = excluded.title,
                updated_at = excluded.updated_at,
                sections_json = excluded.sections_json
            """,
            (
                brief.brief_id,
                brief.analysis_id,
                brief.title,
                brief.created_at,
                brief.updated_at,
                sections_payload,
            ),
        )


def get_brief_record(brief_id: str, database_url: Optional[str] = None) -> Optional[Brief]:
    """Retrieve a brief by its ID."""
    with get_connection(database_url) as conn:
        row = conn.execute("SELECT * FROM briefs WHERE id = ?", (brief_id,)).fetchone()
    if row is None:
        return None
    raw_sections = json.loads(row["sections_json"])
    return Brief(
        brief_id=row["id"],
        analysis_id=row["analysis_id"],
        title=row["title"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        sections=[BriefSection.model_validate(item) for item in raw_sections],
    )


def get_latest_brief_for_analysis(
    analysis_id: str, database_url: Optional[str] = None
) -> Optional[Brief]:
    """Return the most recently updated brief for a given analysis, if any."""
    with get_connection(database_url) as conn:
        row = conn.execute(
            "SELECT * FROM briefs WHERE analysis_id = ? ORDER BY updated_at DESC LIMIT 1",
            (analysis_id,),
        ).fetchone()
    if row is None:
        return None
    raw_sections = json.loads(row["sections_json"])
    return Brief(
        brief_id=row["id"],
        analysis_id=row["analysis_id"],
        title=row["title"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        sections=[BriefSection.model_validate(item) for item in raw_sections],
    )


def list_history(limit: int = 50, database_url: Optional[str] = None) -> list[HistoryItem]:
    """Return recent analyses joined with their latest brief_id (if generated)."""
    with get_connection(database_url) as conn:
        rows = conn.execute(
            """
            SELECT
                a.id,
                a.created_at,
                a.original_text,
                a.analysis_json,
                a.readiness_json,
                (
                    SELECT b.id FROM briefs b
                    WHERE b.analysis_id = a.id
                    ORDER BY b.updated_at DESC
                    LIMIT 1
                ) AS latest_brief_id
            FROM analyses a
            ORDER BY a.created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    items: list[HistoryItem] = []
    for row in rows:
        analysis = AnalysisResult.model_validate_json(row["analysis_json"])
        readiness = ReadinessScore.model_validate_json(row["readiness_json"])
        preview = row["original_text"].strip().replace("\n", " ")
        if len(preview) > 120:
            preview = preview[:117] + "..."
        items.append(
            HistoryItem(
                analysis_id=row["id"],
                created_at=row["created_at"],
                project_summary=analysis.project_summary,
                original_text_preview=preview,
                score=readiness.score,
                band=readiness.band,
                brief_id=row["latest_brief_id"],
            )
        )
    return items


def check_db_health(database_url: Optional[str] = None) -> str:
    """Verify SQLite connectivity for GET /api/health."""
    with get_connection(database_url) as conn:
        conn.execute("SELECT 1").fetchone()
    return "ok"
