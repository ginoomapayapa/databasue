from __future__ import annotations

import math
import time
from typing import Any

from app.db import get_conn

SORT_COLUMN_MAP: dict[str, str] = {
    "title": "title",
    "author": "author",
    "publication_year": "publication_year_num",
    "item_count": "item_count",
}


def execute_search(
    *,
    q: str = "",
    field: str = "all",
    item_type: str = "",
    item_collection: str = "",
    item_location: str = "",
    publication_year: str = "",
    report_date: str = "",
    floating_item: str = "",
    sort_by: str = "title",
    sort_order: str = "asc",
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    start_ts = time.perf_counter()

    where_clauses: list[str] = []
    params: list[Any] = []

    term = q.strip()
    if term:
        like_term = f"%{term}%"
        if field == "title":
            where_clauses.append("title ILIKE %s")
            params.append(like_term)
        elif field == "author":
            where_clauses.append("author ILIKE %s")
            params.append(like_term)
        elif field == "isbn":
            where_clauses.append("isbn_raw ILIKE %s")
            params.append(like_term)
        elif field == "subject":
            where_clauses.append("subjects_raw ILIKE %s")
            params.append(like_term)
        elif field == "bibnum":
            if term.isdigit():
                where_clauses.append("bib_num = %s")
                params.append(int(term))
            else:
                where_clauses.append("CAST(bib_num AS TEXT) ILIKE %s")
                params.append(like_term)
        else:
            # All Fields / Keyword
            if term.isdigit():
                where_clauses.append(
                    "(title ILIKE %s OR author ILIKE %s OR subjects_raw ILIKE %s "
                    "OR isbn_raw ILIKE %s OR bib_num = %s)"
                )
                params.extend([like_term, like_term, like_term, like_term, int(term)])
            else:
                where_clauses.append(
                    "(title ILIKE %s OR author ILIKE %s OR subjects_raw ILIKE %s "
                    "OR isbn_raw ILIKE %s)"
                )
                params.extend([like_term, like_term, like_term, like_term])

    if item_type.strip():
        where_clauses.append("item_type = %s")
        params.append(item_type.strip())

    if item_collection.strip():
        where_clauses.append("item_collection = %s")
        params.append(item_collection.strip())

    if item_location.strip():
        where_clauses.append("item_location = %s")
        params.append(item_location.strip())

    if publication_year.strip():
        pub = publication_year.strip()
        if pub.isdigit() and len(pub) == 4:
            where_clauses.append(
                "(publication_year_num = %s OR publication_year_raw = %s)"
            )
            params.extend([int(pub), pub])
        else:
            where_clauses.append("publication_year_raw = %s")
            params.append(pub)

    if report_date.strip():
        where_clauses.append("report_date = %s::date")
        params.append(report_date.strip())

    if floating_item.strip():
        where_clauses.append("floating_item = %s")
        params.append(floating_item.strip())

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    sort_col = SORT_COLUMN_MAP.get(sort_by, "title")
    order_dir = "DESC" if sort_order.lower() == "desc" else "ASC"
    offset = (page - 1) * page_size

    count_sql = f"SELECT COUNT(*) AS total FROM library_inventory {where_sql}"
    data_sql = f"""
        SELECT
            id,
            bib_num,
            title,
            author,
            isbn_raw AS isbn,
            publication_year_raw AS publication_year,
            publication_year_num,
            publisher,
            subjects_raw AS subjects,
            item_type,
            item_collection,
            floating_item,
            item_location,
            TO_CHAR(report_date, 'YYYY-MM-DD') AS report_date,
            item_count,
            batch_id
        FROM library_inventory
        {where_sql}
        ORDER BY {sort_col} {order_dir} NULLS LAST, id ASC
        LIMIT %s OFFSET %s
    """

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(count_sql, params)
            total = int(cur.fetchone()["total"])

            cur.execute(data_sql, [*params, page_size, offset])
            rows = cur.fetchall()

    elapsed_ms = (time.perf_counter() - start_ts) * 1000.0
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1

    return {
        "items": rows,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "execution_time_ms": round(elapsed_ms, 2),
    }


def get_filter_options() -> dict[str, list[dict[str, str]]]:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT code AS value, description AS label
                FROM item_type_codes
                ORDER BY code ASC
                """
            )
            item_types = [
                {"value": r["value"], "label": r["label"] or ""}
                for r in cur.fetchall()
            ]

            cur.execute(
                """
                SELECT code AS value, description AS label
                FROM item_collection_codes
                ORDER BY code ASC
                """
            )
            item_collections = [
                {"value": r["value"], "label": r["label"] or ""}
                for r in cur.fetchall()
            ]

            cur.execute(
                """
                SELECT DISTINCT item_location AS value
                FROM library_inventory
                WHERE item_location IS NOT NULL AND item_location <> ''
                ORDER BY item_location ASC
                LIMIT 200
                """
            )
            item_locations = [{"value": r["value"]} for r in cur.fetchall()]

            cur.execute(
                """
                SELECT DISTINCT publication_year_num AS yr
                FROM library_inventory
                WHERE publication_year_num IS NOT NULL
                ORDER BY publication_year_num DESC
                LIMIT 200
                """
            )
            publication_years = [{"value": str(r["yr"])} for r in cur.fetchall()]

            cur.execute(
                """
                SELECT DISTINCT TO_CHAR(report_date, 'YYYY-MM-DD') AS dt
                FROM library_inventory
                WHERE report_date IS NOT NULL
                ORDER BY dt DESC
                LIMIT 100
                """
            )
            report_dates = [{"value": r["dt"]} for r in cur.fetchall()]

            cur.execute(
                """
                SELECT DISTINCT floating_item AS value
                FROM library_inventory
                WHERE floating_item IS NOT NULL AND floating_item <> ''
                ORDER BY floating_item ASC
                LIMIT 50
                """
            )
            floating_items = [{"value": r["value"]} for r in cur.fetchall()]

    return {
        "item_types": item_types,
        "item_collections": item_collections,
        "item_locations": item_locations,
        "publication_years": publication_years,
        "report_dates": report_dates,
        "floating_items": floating_items,
    }


def get_resource_by_id(resource_id: int) -> dict[str, Any] | None:
    sql = """
        SELECT
            li.id,
            li.bib_num,
            li.title,
            li.author,
            li.isbn_raw AS isbn,
            li.publication_year_raw AS publication_year,
            li.publication_year_num,
            li.publisher,
            li.subjects_raw AS subjects,
            li.item_type,
            itc.description AS item_type_description,
            li.item_collection,
            icc.description AS item_collection_description,
            li.floating_item,
            li.item_location,
            TO_CHAR(li.report_date, 'YYYY-MM-DD') AS report_date,
            li.item_count,
            li.batch_id
        FROM library_inventory li
        LEFT JOIN item_type_codes itc ON itc.code = li.item_type
        LEFT JOIN item_collection_codes icc ON icc.code = li.item_collection
        WHERE li.id = %s
    """
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(sql, (resource_id,))
            return cur.fetchone()
