from __future__ import annotations

import json
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator, List, Optional

from .config import get_database_path
from .schemas import (
    AnalysisRecord,
    AnalysisSummary,
    AnalysisUpdateRequest,
    DashboardStats,
)


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _connect(db_path: Optional[Path] = None) -> sqlite3.Connection:
    target = db_path or get_database_path()
    conn = sqlite3.connect(str(target), timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


@contextmanager
def get_conn(db_path: Optional[Path] = None) -> Iterator[sqlite3.Connection]:
    conn = _connect(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Optional[Path] = None) -> None:
    with get_conn(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS analyses (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                original_request TEXT NOT NULL,
                confirmed_count INTEGER NOT NULL DEFAULT 0,
                unclear_count INTEGER NOT NULL DEFAULT 0,
                missing_count INTEGER NOT NULL DEFAULT 0,
                ambiguity_count INTEGER NOT NULL DEFAULT 0,
                checklist_total INTEGER NOT NULL DEFAULT 0,
                checklist_completed INTEGER NOT NULL DEFAULT 0,
                provider_used TEXT NOT NULL DEFAULT '',
                model_used TEXT NOT NULL DEFAULT '',
                payload_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_analyses_updated_at ON analyses(updated_at DESC)"
        )


def _row_to_summary(row: sqlite3.Row) -> AnalysisSummary:
    original = row["original_request"] or ""
    preview = original.strip().replace("\n", " ")
    if len(preview) > 160:
        preview = preview[:157].rstrip() + "..."
    return AnalysisSummary(
        id=row["id"],
        title=row["title"],
        original_request_preview=preview,
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        confirmed_count=row["confirmed_count"],
        unclear_count=row["unclear_count"],
        missing_count=row["missing_count"],
        ambiguity_count=row["ambiguity_count"],
        checklist_total=row["checklist_total"],
        checklist_completed=row["checklist_completed"],
        provider_used=row["provider_used"],
        model_used=row["model_used"],
    )


def _row_to_record(row: sqlite3.Row) -> AnalysisRecord:
    payload = json.loads(row["payload_json"])
    return AnalysisRecord.model_validate(payload)


def create_analysis(record: AnalysisRecord, db_path: Optional[Path] = None) -> AnalysisRecord:
    if not record.id:
        record.id = str(uuid.uuid4())
    now = utc_now_iso()
    record.created_at = record.created_at or now
    record.updated_at = record.updated_at or now

    checklist_total = len(record.checklist)
    checklist_completed = sum(1 for item in record.checklist if item.completed)

    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO analyses (
                id, title, original_request,
                confirmed_count, unclear_count, missing_count, ambiguity_count,
                checklist_total, checklist_completed,
                provider_used, model_used, payload_json,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record.id,
                record.title,
                record.original_request,
                len(record.confirmed),
                len(record.unclear),
                len(record.missing),
                len(record.ambiguity_radar),
                checklist_total,
                checklist_completed,
                record.provider_used,
                record.model_used,
                record.model_dump_json(),
                record.created_at,
                record.updated_at,
            ),
        )
    return record


def list_analyses(
    search: Optional[str] = None,
    limit: Optional[int] = None,
    db_path: Optional[Path] = None,
) -> List[AnalysisSummary]:
    query = "SELECT * FROM analyses"
    params: list = []
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query += " WHERE title LIKE ? OR original_request LIKE ?"
        params.extend([pattern, pattern])
    query += " ORDER BY updated_at DESC"
    if limit is not None and limit > 0:
        query += " LIMIT ?"
        params.append(limit)

    with get_conn(db_path) as conn:
        rows = conn.execute(query, params).fetchall()
    return [_row_to_summary(row) for row in rows]


def get_analysis(analysis_id: str, db_path: Optional[Path] = None) -> Optional[AnalysisRecord]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM analyses WHERE id = ?", (analysis_id,)).fetchone()
    if not row:
        return None
    return _row_to_record(row)


def update_analysis(
    analysis_id: str,
    patch: AnalysisUpdateRequest,
    db_path: Optional[Path] = None,
) -> Optional[AnalysisRecord]:
    existing = get_analysis(analysis_id, db_path=db_path)
    if not existing:
        return None

    updated = existing.model_copy(deep=True)
    if patch.title is not None and patch.title.strip():
        updated.title = patch.title.strip()
    if patch.brief is not None:
        updated.brief = patch.brief
        # Keep record title aligned if brief title was explicitly updated and title wasn't overridden separately.
        if patch.title is None and patch.brief.project_title.strip():
            candidate = patch.brief.project_title.strip()
            if candidate.lower() != "to be confirmed":
                updated.title = candidate
    if patch.checklist is not None:
        updated.checklist = patch.checklist
    if patch.client_questions is not None:
        updated.client_questions = patch.client_questions

    updated.updated_at = utc_now_iso()
    checklist_total = len(updated.checklist)
    checklist_completed = sum(1 for item in updated.checklist if item.completed)

    with get_conn(db_path) as conn:
        conn.execute(
            """
            UPDATE analyses
            SET title = ?,
                confirmed_count = ?,
                unclear_count = ?,
                missing_count = ?,
                ambiguity_count = ?,
                checklist_total = ?,
                checklist_completed = ?,
                payload_json = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (
                updated.title,
                len(updated.confirmed),
                len(updated.unclear),
                len(updated.missing),
                len(updated.ambiguity_radar),
                checklist_total,
                checklist_completed,
                updated.model_dump_json(),
                updated.updated_at,
                analysis_id,
            ),
        )
    return updated


def delete_analysis(analysis_id: str, db_path: Optional[Path] = None) -> bool:
    with get_conn(db_path) as conn:
        cursor = conn.execute("DELETE FROM analyses WHERE id = ?", (analysis_id,))
        return cursor.rowcount > 0


def get_dashboard_stats(db_path: Optional[Path] = None) -> DashboardStats:
    with get_conn(db_path) as conn:
        row = conn.execute(
            """
            SELECT
                COUNT(*) AS total_requests,
                COALESCE(SUM(confirmed_count), 0) AS total_confirmed,
                COALESCE(SUM(unclear_count), 0) AS total_unclear,
                COALESCE(SUM(missing_count), 0) AS total_missing,
                COALESCE(SUM(ambiguity_count), 0) AS total_ambiguities,
                COALESCE(SUM(checklist_total), 0) AS total_checklist_items,
                COALESCE(SUM(checklist_completed), 0) AS completed_checklist_items
            FROM analyses
            """
        ).fetchone()
    recent = list_analyses(limit=6, db_path=db_path)
    return DashboardStats(
        total_requests=int(row["total_requests"]),
        total_confirmed=int(row["total_confirmed"]),
        total_unclear=int(row["total_unclear"]),
        total_missing=int(row["total_missing"]),
        total_ambiguities=int(row["total_ambiguities"]),
        total_checklist_items=int(row["total_checklist_items"]),
        completed_checklist_items=int(row["completed_checklist_items"]),
        recent_analyses=recent,
    )
