from __future__ import annotations

import csv
import hashlib
import io
import json
import re
import threading
import uuid
from pathlib import Path
from typing import Any

from fastapi import HTTPException, UploadFile, status

from app.config import settings
from app.db import get_conn

UPLOAD_ID_RE = re.compile(r"^[a-f0-9]{32}$")

EXPECTED_HEADERS = [
    "BibNum",
    "Title",
    "Author",
    "ISBN",
    "PublicationYear",
    "Publisher",
    "Subjects",
    "ItemType",
    "ItemCollection",
    "FloatingItem",
    "ItemLocation",
    "ReportDate",
    "ItemCount",
]

IMPORT_ADVISORY_LOCK_ID = 99887766


def _staging_dir() -> Path:
    settings.csv_staging_dir.mkdir(parents=True, exist_ok=True)
    return settings.csv_staging_dir


def _validate_upload_id(upload_id: str) -> str:
    if not UPLOAD_ID_RE.fullmatch(upload_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid upload identifier.",
        )
    return upload_id


def _part_path(upload_id: str) -> Path:
    return _staging_dir() / f"{upload_id}.csv.part"


def _csv_path(upload_id: str) -> Path:
    return _staging_dir() / f"{upload_id}.csv"


def _meta_path(upload_id: str) -> Path:
    return _staging_dir() / f"{upload_id}.meta.json"


def init_upload(filename: str, file_size_bytes: int) -> dict[str, Any]:
    if not filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .csv files are accepted.",
        )
    upload_id = uuid.uuid4().hex
    meta = {
        "upload_id": upload_id,
        "filename": Path(filename).name,
        "file_size_bytes": file_size_bytes,
    }
    _meta_path(upload_id).write_text(json.dumps(meta), encoding="utf-8")
    # Create empty .part file
    _part_path(upload_id).write_bytes(b"")
    return {
        "upload_id": upload_id,
        "chunk_size_bytes": settings.chunk_size_bytes,
    }


async def write_upload_chunk(
    upload_id: str,
    chunk: UploadFile,
    offset: int,
) -> dict[str, int]:
    _validate_upload_id(upload_id)
    part_file = _part_path(upload_id)
    if not part_file.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Upload session not found.",
        )

    received = 0
    with part_file.open("r+b") as f:
        f.seek(offset)
        while True:
            buf = await chunk.read(1024 * 1024)
            if not buf:
                break
            f.write(buf)
            received += len(buf)

    return {"received_bytes": offset + received}


def complete_upload(upload_id: str) -> dict[str, Any]:
    _validate_upload_id(upload_id)
    part_file = _part_path(upload_id)
    meta_file = _meta_path(upload_id)
    final_file = _csv_path(upload_id)

    if not meta_file.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Upload metadata not found.",
        )
    if part_file.exists():
        part_file.replace(final_file)
    elif not final_file.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Staged CSV file not found.",
        )

    meta = json.loads(meta_file.read_text(encoding="utf-8"))
    actual_size = final_file.stat().st_size

    # Stream SHA-256 in 4 MiB blocks
    sha256 = hashlib.sha256()
    with final_file.open("rb") as f:
        while block := f.read(4 * 1024 * 1024):
            sha256.update(block)
    digest = sha256.hexdigest()

    # Sniff encoding and CSV delimiter from first 64 KiB
    head_bytes = final_file.open("rb").read(65536)
    encoding = "utf-8-sig"
    try:
        head_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        encoding = "latin-1"

    delimiter = ","
    detected_headers: list[str] = []
    sample_rows: list[dict[str, str]] = []

    with final_file.open("r", encoding=encoding, errors="replace", newline="") as f:
        sample_text = f.read(65536)
        f.seek(0)
        try:
            dialect = csv.Sniffer().sniff(sample_text, delimiters=",;\t|")
            delimiter = dialect.delimiter
        except csv.Error:
            dialect = csv.excel
            delimiter = ","

        reader = csv.reader(f, delimiter=delimiter, quotechar='"')
        detected_headers = [h.strip() for h in next(reader, [])]
        for _ in range(20):
            row = next(reader, None)
            if row is None:
                break
            sample_rows.append(
                {
                    detected_headers[i]: (row[i] if i < len(row) else "")
                    for i in range(len(detected_headers))
                }
            )

    header_lookup = {h.lower(): h for h in detected_headers}
    missing_headers = [
        h for h in EXPECTED_HEADERS if h.lower() not in header_lookup
    ]

    duplicate_batch_id: int | None = None
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id FROM import_batches
                WHERE file_sha256 = %s AND status = 'COMPLETED'
                ORDER BY id DESC LIMIT 1
                """,
                (digest,),
            )
            dup = cur.fetchone()
            if dup:
                duplicate_batch_id = int(dup["id"])

    meta.update(
        {
            "file_size_bytes": actual_size,
            "file_sha256": digest,
            "encoding": encoding,
            "delimiter": delimiter,
            "detected_headers": detected_headers,
            "missing_required_headers": missing_headers,
        }
    )
    meta_file.write_text(json.dumps(meta), encoding="utf-8")

    return {
        "upload_id": upload_id,
        "filename": meta["filename"],
        "file_size_bytes": actual_size,
        "file_sha256": digest,
        "is_duplicate": duplicate_batch_id is not None,
        "duplicate_batch_id": duplicate_batch_id,
        "delimiter": delimiter,
        "encoding": encoding,
        "detected_headers": detected_headers,
        "missing_required_headers": missing_headers,
        "sample_rows": sample_rows,
    }


def start_import_batch(
    *,
    upload_id: str,
    import_mode: str,
    allow_duplicate: bool,
    admin_user_id: int,
) -> dict[str, Any]:
    _validate_upload_id(upload_id)
    if import_mode not in ("APPEND", "REPLACE"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="import_mode must be APPEND or REPLACE.",
        )

    csv_file = _csv_path(upload_id)
    meta_file = _meta_path(upload_id)
    if not csv_file.exists() or not meta_file.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Staged upload not found. Please upload the CSV first.",
        )

    meta = json.loads(meta_file.read_text(encoding="utf-8"))
    if meta.get("missing_required_headers"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing required CSV headers: {', '.join(meta['missing_required_headers'])}",
        )

    digest = meta["file_sha256"]

    with get_conn() as conn:
        with conn.cursor() as cur:
            if not allow_duplicate:
                cur.execute(
                    """
                    SELECT id FROM import_batches
                    WHERE file_sha256 = %s AND status = 'COMPLETED'
                    LIMIT 1
                    """,
                    (digest,),
                )
                if cur.fetchone():
                    raise HTTPException(
                        status_code=status.HTTP_409_CONFLICT,
                        detail="Duplicate CSV already imported. Enable allow_duplicate to override.",
                    )

            cur.execute(
                """
                INSERT INTO import_batches (
                    filename, file_size_bytes, file_sha256,
                    import_mode, status, progress_percent, initiated_by
                )
                VALUES (%s, %s, %s, %s, 'UPLOADED', 0, %s)
                RETURNING
                    id, filename, file_size_bytes, file_sha256,
                    import_mode, status, total_rows, inserted_rows,
                    rejected_rows, progress_percent, started_at,
                    completed_at, error_summary
                """,
                (
                    meta["filename"],
                    meta["file_size_bytes"],
                    digest,
                    import_mode,
                    admin_user_id,
                ),
            )
            batch = cur.fetchone()
        conn.commit()

    thread = threading.Thread(
        target=_run_import_job,
        args=(int(batch["id"]), csv_file, meta, import_mode, allow_duplicate),
        daemon=True,
    )
    thread.start()
    return _serialize_batch(batch)


def _update_batch_status(
    batch_id: int,
    status_val: str,
    *,
    progress: int | None = None,
    total_rows: int | None = None,
    inserted_rows: int | None = None,
    rejected_rows: int | None = None,
    error_summary: str | None = None,
    completed: bool = False,
) -> None:
    fields = ["status = %s"]
    params: list[Any] = [status_val]
    if progress is not None:
        fields.append("progress_percent = %s")
        params.append(progress)
    if total_rows is not None:
        fields.append("total_rows = %s")
        params.append(total_rows)
    if inserted_rows is not None:
        fields.append("inserted_rows = %s")
        params.append(inserted_rows)
    if rejected_rows is not None:
        fields.append("rejected_rows = %s")
        params.append(rejected_rows)
    if error_summary is not None:
        fields.append("error_summary = %s")
        params.append(error_summary)
    if completed:
        fields.append("completed_at = NOW()")

    params.append(batch_id)
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"UPDATE import_batches SET {', '.join(fields)} WHERE id = %s",
                params,
            )
        conn.commit()


def _flush_staging_buffer(
    cur: Any,
    rows: list[list[str]],
) -> None:
    if not rows:
        return
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerows(rows)
    buf.seek(0)
    with cur.copy(
        """
        COPY inventory_staging (
            batch_id, raw_line_no, bib_num, title, author, isbn,
            publication_year, publisher, subjects, item_type,
            item_collection, floating_item, item_location, report_date, item_count
        ) FROM STDIN WITH (FORMAT csv)
        """
    ) as copy:
        while chunk := buf.read(65536):
            copy.write(chunk)


def _run_import_job(
    batch_id: int,
    csv_file: Path,
    meta: dict[str, Any],
    import_mode: str,
    allow_duplicate: bool,
) -> None:
    encoding = meta.get("encoding", "utf-8-sig")
    delimiter = meta.get("delimiter", ",")
    headers = meta.get("detected_headers", [])
    col_map = {h.lower(): idx for idx, h in enumerate(headers)}
    col_indices = [col_map[h.lower()] for h in EXPECTED_HEADERS]
    expected_col_count = len(headers)

    total_rows = 0
    malformed_count = 0

    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT pg_try_advisory_lock(%s) AS locked",
                    (IMPORT_ADVISORY_LOCK_ID,),
                )
                if not cur.fetchone()["locked"]:
                    raise RuntimeError(
                        "Another CSV import job is currently in progress."
                    )

            try:
                _update_batch_status(batch_id, "STAGING", progress=5)

                with conn.cursor() as cur:
                    cur.execute("TRUNCATE TABLE inventory_staging")
                conn.commit()

                stage_buffer: list[list[str]] = []
                rejected_buffer: list[tuple[int, int, str, str]] = []

                with csv_file.open(
                    "r", encoding=encoding, errors="replace", newline=""
                ) as f:
                    reader = csv.reader(f, delimiter=delimiter, quotechar='"')
                    next(reader, None)  # skip header

                    for line_idx, raw_row in enumerate(reader, start=2):
                        total_rows += 1
                        if len(raw_row) != expected_col_count:
                            malformed_count += 1
                            rejected_buffer.append(
                                (
                                    batch_id,
                                    line_idx,
                                    delimiter.join(raw_row)[:2000],
                                    f"Expected {expected_col_count} columns, got {len(raw_row)}",
                                )
                            )
                            if len(rejected_buffer) >= 1000:
                                with conn.cursor() as cur:
                                    cur.executemany(
                                        """
                                        INSERT INTO import_rejected_records
                                            (batch_id, line_number, raw_payload, rejection_reason)
                                        VALUES (%s, %s, %s, %s)
                                        """,
                                        rejected_buffer,
                                    )
                                conn.commit()
                                rejected_buffer.clear()
                            continue

                        ordered = [raw_row[i].strip() for i in col_indices]
                        stage_buffer.append([str(batch_id), str(line_idx), *ordered])

                        if len(stage_buffer) >= settings.copy_batch_rows:
                            with conn.cursor() as cur:
                                _flush_staging_buffer(cur, stage_buffer)
                            conn.commit()
                            stage_buffer.clear()

                    if stage_buffer:
                        with conn.cursor() as cur:
                            _flush_staging_buffer(cur, stage_buffer)
                        conn.commit()
                        stage_buffer.clear()

                    if rejected_buffer:
                        with conn.cursor() as cur:
                            cur.executemany(
                                """
                                INSERT INTO import_rejected_records
                                    (batch_id, line_number, raw_payload, rejection_reason)
                                VALUES (%s, %s, %s, %s)
                                """,
                                rejected_buffer,
                            )
                        conn.commit()
                        rejected_buffer.clear()

                _update_batch_status(
                    batch_id,
                    "VALIDATING",
                    progress=55,
                    total_rows=total_rows,
                )

                # Validate staged rows and log invalid numeric/date rows
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO import_rejected_records
                            (batch_id, line_number, raw_payload, rejection_reason)
                        SELECT
                            s.batch_id,
                            s.raw_line_no,
                            concat_ws(',', s.bib_num, left(s.title, 120), s.report_date, s.item_count),
                            CASE
                                WHEN NULLIF(s.bib_num, '') IS NOT NULL AND s.bib_num !~ '^[0-9]+$'
                                    THEN 'Invalid BibNum (non-numeric)'
                                WHEN NULLIF(s.item_count, '') IS NOT NULL AND s.item_count !~ '^-?[0-9]+$'
                                    THEN 'Invalid ItemCount (non-integer)'
                                WHEN NULLIF(s.report_date, '') IS NOT NULL
                                     AND s.report_date !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?)?$'
                                     AND s.report_date !~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}'
                                    THEN 'Unrecognized ReportDate format'
                                ELSE 'Validation error'
                            END
                        FROM inventory_staging s
                        WHERE s.batch_id = %s
                          AND (
                            (NULLIF(s.bib_num, '') IS NOT NULL AND s.bib_num !~ '^[0-9]+$')
                            OR (NULLIF(s.item_count, '') IS NOT NULL AND s.item_count !~ '^-?[0-9]+$')
                            OR (
                                NULLIF(s.report_date, '') IS NOT NULL
                                AND s.report_date !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?)?$'
                                AND s.report_date !~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}'
                            )
                          )
                        """,
                        (batch_id,),
                    )
                    sql_rejected = cur.rowcount or 0
                conn.commit()

                total_rejected = malformed_count + sql_rejected
                _update_batch_status(
                    batch_id,
                    "COMMITTING",
                    progress=75,
                    rejected_rows=total_rejected,
                )

                insert_select_sql = """
                    SELECT
                        s.batch_id,
                        NULLIF(s.bib_num, '')::bigint,
                        NULLIF(s.title, ''),
                        NULLIF(s.author, ''),
                        NULLIF(s.isbn, ''),
                        NULLIF(s.publication_year, ''),
                        CASE
                            WHEN substring(s.publication_year FROM '(1[0-9]{3}|20[0-9]{2})') IS NOT NULL
                            THEN substring(s.publication_year FROM '(1[0-9]{3}|20[0-9]{2})')::smallint
                            ELSE NULL
                        END,
                        NULLIF(s.publisher, ''),
                        NULLIF(s.subjects, ''),
                        LEFT(NULLIF(s.item_type, ''), 32),
                        LEFT(NULLIF(s.item_collection, ''), 32),
                        NULLIF(s.floating_item, ''),
                        LEFT(NULLIF(s.item_location, ''), 32),
                        CASE
                            WHEN NULLIF(s.report_date, '') IS NULL THEN NULL
                            WHEN s.report_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?)?$'
                                THEN left(s.report_date, 10)::date
                            WHEN s.report_date ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}'
                                THEN to_date(split_part(s.report_date, ' ', 1), 'MM/DD/YYYY')
                            ELSE NULL
                        END,
                        NULLIF(s.item_count, '')::integer
                    FROM inventory_staging s
                    WHERE s.batch_id = %s
                      AND (NULLIF(s.bib_num, '') IS NULL OR s.bib_num ~ '^[0-9]+$')
                      AND (NULLIF(s.item_count, '') IS NULL OR s.item_count ~ '^-?[0-9]+$')
                      AND (
                          NULLIF(s.report_date, '') IS NULL
                          OR s.report_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}([T ][0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]+)?)?$'
                          OR s.report_date ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}'
                      )
                """

                inserted_rows = 0
                with conn.cursor() as cur:
                    if import_mode == "APPEND":
                        cur.execute(
                            f"""
                            INSERT INTO library_inventory (
                                batch_id, bib_num, title, author, isbn_raw,
                                publication_year_raw, publication_year_num, publisher,
                                subjects_raw, item_type, item_collection,
                                floating_item, item_location, report_date, item_count
                            )
                            {insert_select_sql}
                            """,
                            (batch_id,),
                        )
                        inserted_rows = cur.rowcount or 0
                    else:
                        # Atomic REPLACE via shadow table so existing valid records survive any failure
                        cur.execute("DROP TABLE IF EXISTS library_inventory_next")
                        cur.execute(
                            """
                            CREATE TABLE library_inventory_next (
                                LIKE library_inventory INCLUDING ALL
                            )
                            """
                        )
                        cur.execute(
                            f"""
                            INSERT INTO library_inventory_next (
                                batch_id, bib_num, title, author, isbn_raw,
                                publication_year_raw, publication_year_num, publisher,
                                subjects_raw, item_type, item_collection,
                                floating_item, item_location, report_date, item_count
                            )
                            {insert_select_sql}
                            """,
                            (batch_id,),
                        )
                        inserted_rows = cur.rowcount or 0

                        cur.execute("DROP TABLE IF EXISTS library_inventory_old")
                        cur.execute(
                            "ALTER TABLE library_inventory RENAME TO library_inventory_old"
                        )
                        cur.execute(
                            "ALTER TABLE library_inventory_next RENAME TO library_inventory"
                        )
                        cur.execute(
                            "ALTER SEQUENCE IF EXISTS library_inventory_id_seq OWNED BY library_inventory.id"
                        )
                        cur.execute("DROP TABLE library_inventory_old")

                    # If allow_duplicate overridden on an identical SHA-256, drop older completed lock or keep status
                    if allow_duplicate:
                        cur.execute(
                            "DROP INDEX IF EXISTS uq_import_batches_completed_sha256"
                        )
                conn.commit()

                # Run ANALYZE & clean staging
                with conn.cursor() as cur:
                    cur.execute("TRUNCATE TABLE inventory_staging")
                    cur.execute("ANALYZE library_inventory")
                conn.commit()

                _update_batch_status(
                    batch_id,
                    "COMPLETED",
                    progress=100,
                    total_rows=total_rows,
                    inserted_rows=inserted_rows,
                    rejected_rows=total_rejected,
                    completed=True,
                )
            finally:
                with conn.cursor() as cur:
                    cur.execute(
                        "SELECT pg_advisory_unlock(%s)",
                        (IMPORT_ADVISORY_LOCK_ID,),
                    )
                conn.commit()
    except Exception as exc:
        _update_batch_status(
            batch_id,
            "FAILED",
            total_rows=total_rows,
            rejected_rows=malformed_count,
            error_summary=str(exc)[:1500],
            completed=True,
        )


def _serialize_batch(row: dict[str, Any]) -> dict[str, Any]:
    out = dict(row)
    for k in ("started_at", "completed_at"):
        if out.get(k) is not None:
            out[k] = out[k].isoformat()
    return out


def get_batch_status(batch_id: int) -> dict[str, Any] | None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    id, filename, file_size_bytes, file_sha256,
                    import_mode, status, total_rows, inserted_rows,
                    rejected_rows, progress_percent, started_at,
                    completed_at, error_summary
                FROM import_batches
                WHERE id = %s
                """,
                (batch_id,),
            )
            row = cur.fetchone()
    return _serialize_batch(row) if row else None


def list_import_batches() -> list[dict[str, Any]]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    id, filename, file_size_bytes, file_sha256,
                    import_mode, status, total_rows, inserted_rows,
                    rejected_rows, progress_percent, started_at,
                    completed_at, error_summary
                FROM import_batches
                ORDER BY id DESC
                LIMIT 100
                """
            )
            rows = cur.fetchall()
    return [_serialize_batch(r) for r in rows]


def list_rejected_records(
    batch_id: int, page: int = 1, page_size: int = 50
) -> dict[str, Any]:
    offset = (page - 1) * page_size
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT COUNT(*) AS total FROM import_rejected_records WHERE batch_id = %s",
                (batch_id,),
            )
            total = int(cur.fetchone()["total"])

            cur.execute(
                """
                SELECT id, batch_id, line_number, raw_payload, rejection_reason, created_at
                FROM import_rejected_records
                WHERE batch_id = %s
                ORDER BY line_number ASC
                LIMIT %s OFFSET %s
                """,
                (batch_id, page_size, offset),
            )
            items = cur.fetchall()
    for item in items:
        if item.get("created_at") is not None:
            item["created_at"] = item["created_at"].isoformat()
    return {"items": items, "total": total}


def get_database_stats() -> dict[str, Any]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    (SELECT COUNT(*) FROM library_inventory) AS total_records,
                    pg_size_pretty(pg_database_size(current_database())) AS database_size_pretty,
                    pg_size_pretty(pg_table_size('library_inventory')) AS table_size_pretty,
                    pg_size_pretty(pg_indexes_size('library_inventory')) AS indexes_size_pretty
                """
            )
            stats = cur.fetchone()

            cur.execute(
                """
                SELECT status, completed_at, started_at
                FROM import_batches
                ORDER BY id DESC LIMIT 1
                """
            )
            last_batch = cur.fetchone()

    last_ts = None
    last_status = None
    if last_batch:
        dt = last_batch["completed_at"] or last_batch["started_at"]
        last_ts = dt.isoformat() if dt else None
        last_status = last_batch["status"]

    return {
        "total_records": int(stats["total_records"]),
        "database_size_pretty": stats["database_size_pretty"],
        "table_size_pretty": stats["table_size_pretty"],
        "indexes_size_pretty": stats["indexes_size_pretty"],
        "last_import_at": last_ts,
        "last_import_status": last_status,
    }
