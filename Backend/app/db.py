from __future__ import annotations

from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.config import settings

_pool: ConnectionPool | None = None


def init_pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        _pool = ConnectionPool(
            conninfo=settings.database_url,
            min_size=2,
            max_size=20,
            kwargs={"row_factory": dict_row},
            open=True,
        )
    return _pool


def close_pool() -> None:
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


@contextmanager
def get_conn() -> Iterator[psycopg.Connection]:
    pool = init_pool()
    with pool.connection() as conn:
        yield conn


def ensure_schema_applied() -> None:
    """Apply baseline DDL idempotently if running outside Docker initdb."""
    candidate_paths = [
        settings.schema_sql_path,
        Path(__file__).resolve().parents[2] / "Database" / "init" / "01_schema.sql",
    ]
    sql_file = next((p for p in candidate_paths if p.exists()), None)
    if sql_file is None:
        return

    sql_text = sql_file.read_text(encoding="utf-8")
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(sql_text)
        conn.commit()
