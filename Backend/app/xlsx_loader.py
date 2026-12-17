from __future__ import annotations

import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

from app.config import settings
from app.db import get_conn

NS = {"main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
CELL_REF_RE = re.compile(r"^([A-Z]+)\d+$")


def _col_letters_to_index(letters: str) -> int:
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return idx - 1


def _parse_xlsx_sheet(
    zf: zipfile.ZipFile,
    sheet_path: str,
    shared_strings: list[str],
) -> list[dict[str, str]]:
    root = ET.fromstring(zf.read(sheet_path))
    raw_rows: list[list[str]] = []

    for row_el in root.findall(".//main:row", NS):
        cells: dict[int, str] = {}
        max_col = -1
        for cell_el in row_el.findall("main:c", NS):
            ref = cell_el.attrib.get("r", "")
            match = CELL_REF_RE.match(ref)
            col_idx = (
                _col_letters_to_index(match.group(1))
                if match
                else max_col + 1
            )
            max_col = max(max_col, col_idx)

            cell_type = cell_el.attrib.get("t", "")
            v_el = cell_el.find("main:v", NS)
            if v_el is None or v_el.text is None:
                val = ""
            elif cell_type == "s":
                val = shared_strings[int(v_el.text)]
            else:
                val = v_el.text
            cells[col_idx] = val.strip()

        if max_col >= 0:
            raw_rows.append([cells.get(i, "") for i in range(max_col + 1)])

    if not raw_rows:
        return []

    headers = raw_rows[0]
    records: list[dict[str, str]] = []
    for row_vals in raw_rows[1:]:
        record = {
            headers[i]: (row_vals[i] if i < len(row_vals) else "")
            for i in range(len(headers))
            if headers[i]
        }
        if record.get("Code"):
            records.append(record)
    return records


def load_reference_codes_from_xlsx() -> None:
    """Idempotently load ItemCollection and ItemType lookup sheets into PostgreSQL."""
    candidates = [
        settings.codes_xlsx_path,
        Path(__file__).resolve().parents[2]
        / "Dataset Sample"
        / "CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx",
    ]
    xlsx_path = next((p for p in candidates if p.exists()), None)
    if xlsx_path is None:
        return

    with zipfile.ZipFile(xlsx_path, "r") as zf:
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            shared_strings = ["".join(si.itertext()) for si in ss_root]

        wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
        rels_root = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
        rel_map = {r.attrib["Id"]: r.attrib["Target"] for r in rels_root}

        sheet_targets: dict[str, str] = {}
        rel_attr = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
        for sheet_el in wb_root.findall(".//main:sheet", NS):
            name = sheet_el.attrib.get("name", "")
            rid = sheet_el.attrib.get(rel_attr, "")
            if rid in rel_map:
                target = rel_map[rid].lstrip("/")
                if not target.startswith("xl/"):
                    target = f"xl/{target}"
                sheet_targets[name] = target

        collection_rows = (
            _parse_xlsx_sheet(zf, sheet_targets["ItemCollection"], shared_strings)
            if "ItemCollection" in sheet_targets
            else []
        )
        type_rows = (
            _parse_xlsx_sheet(zf, sheet_targets["ItemType"], shared_strings)
            if "ItemType" in sheet_targets
            else []
        )

    def to_bool(val: str) -> bool | None:
        upper = val.strip().upper()
        if upper == "YES":
            return True
        if upper == "NO":
            return False
        return None

    with get_conn() as conn:
        with conn.cursor() as cur:
            if type_rows:
                cur.executemany(
                    """
                    INSERT INTO item_type_codes (
                        code, description, included_in_inventory,
                        format_group, format_subgroup,
                        category_group, category_subgroup, age_group
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (code) DO UPDATE SET
                        description = EXCLUDED.description,
                        included_in_inventory = EXCLUDED.included_in_inventory,
                        format_group = EXCLUDED.format_group,
                        format_subgroup = EXCLUDED.format_subgroup,
                        category_group = EXCLUDED.category_group,
                        category_subgroup = EXCLUDED.category_subgroup,
                        age_group = EXCLUDED.age_group
                    """,
                    [
                        (
                            r.get("Code", "")[:32],
                            r.get("Description") or None,
                            to_bool(r.get("CollectionInventoryIncluded", "")),
                            r.get("FormatGroup") or None,
                            r.get("FormatSubgroup") or None,
                            r.get("CategoryGroup") or None,
                            r.get("CategorySubgroup") or None,
                            r.get("AgeGroup") or None,
                        )
                        for r in type_rows
                    ],
                )

            if collection_rows:
                cur.executemany(
                    """
                    INSERT INTO item_collection_codes (
                        code, description, included_in_inventory,
                        format_group, format_subgroup,
                        category_group, category_subgroup, age_group
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (code) DO UPDATE SET
                        description = EXCLUDED.description,
                        included_in_inventory = EXCLUDED.included_in_inventory,
                        format_group = EXCLUDED.format_group,
                        format_subgroup = EXCLUDED.format_subgroup,
                        category_group = EXCLUDED.category_group,
                        category_subgroup = EXCLUDED.category_subgroup,
                        age_group = EXCLUDED.age_group
                    """,
                    [
                        (
                            r.get("Code", "")[:32],
                            r.get("Description") or None,
                            to_bool(r.get("CollectionInventoryIncluded", "")),
                            r.get("FormatGroup") or None,
                            r.get("FormatSubgroup") or None,
                            r.get("CategoryGroup") or None,
                            r.get("CategorySubgroup") or None,
                            r.get("AgeGroup") or None,
                        )
                        for r in collection_rows
                    ],
                )

            # Seed ItemCollection codes present in the full CSV but omitted from the Excel dictionary
            cur.executemany(
                """
                INSERT INTO item_collection_codes (
                    code, description, included_in_inventory,
                    format_group, format_subgroup,
                    category_group, category_subgroup, age_group
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (code) DO NOTHING
                """,
                [
                    ("cadoc", "CA-Government Documents", True, "Print", "Book", "Nonfiction", None, "Adult"),
                    ("cadocr", "CA-Government Documents - Ref", True, "Print", "Book", "Reference", None, "Adult"),
                    ("camapa", "CA-Maps / Atlases", True, "Print", "Book", "Nonfiction", None, "Adult"),
                ],
            )
        conn.commit()
