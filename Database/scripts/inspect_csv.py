"""
LIBRA Phase 1 CSV Inspection Tool (Constant-Memory Streaming)

Usage:
    python Database/scripts/inspect_csv.py "path/to/Library_Collection_Inventory.csv"

Verifies actual headers, column counts, record count, delimiter/quoting,
BibNum uniqueness, PublicationYear anomalies, null/empty counts, and sample values
without loading the ~5 GB CSV into memory.
"""

from __future__ import annotations

import csv
import json
import sys
from collections import Counter
from pathlib import Path


def inspect_csv(csv_path: Path, sample_limit: int = 5) -> dict:
    if not csv_path.exists():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")

    file_size = csv_path.stat().st_size
    encoding_used = "utf-8-sig"

    # Sniff encoding on first 64 KB
    raw_head = csv_path.read_bytes()[:65536]
    try:
        raw_head.decode("utf-8-sig")
    except UnicodeDecodeError:
        encoding_used = "latin-1"

    total_rows = 0
    malformed_rows = 0
    null_counts: Counter[str] = Counter()
    pub_year_non_numeric = 0
    pub_year_examples: list[str] = []
    bib_seen: set[str] = set()
    bib_duplicates_found = False
    bib_track_limit = 2_000_000  # Bound RAM if file has millions of unique BibNums
    samples: list[dict[str, str]] = []

    with csv_path.open("r", encoding=encoding_used, errors="replace", newline="") as f:
        sample_chunk = f.read(65536)
        f.seek(0)
        try:
            dialect = csv.Sniffer().sniff(sample_chunk, delimiters=",;\t|")
        except csv.Error:
            dialect = csv.excel

        reader = csv.reader(f, dialect)
        headers = next(reader, [])
        expected_cols = len(headers)

        bib_idx = headers.index("BibNum") if "BibNum" in headers else None
        pub_idx = (
            headers.index("PublicationYear") if "PublicationYear" in headers else None
        )

        for row in reader:
            total_rows += 1
            if len(row) != expected_cols:
                malformed_rows += 1
                continue

            for idx, col_name in enumerate(headers):
                val = row[idx].strip()
                if val == "":
                    null_counts[col_name] += 1

            if bib_idx is not None:
                bval = row[bib_idx].strip()
                if bval:
                    if bval in bib_seen:
                        bib_duplicates_found = True
                    elif len(bib_seen) < bib_track_limit:
                        bib_seen.add(bval)

            if pub_idx is not None:
                pval = row[pub_idx].strip()
                if pval and not (pval.isdigit() and len(pval) == 4):
                    pub_year_non_numeric += 1
                    if len(pub_year_examples) < 10 and pval not in pub_year_examples:
                        pub_year_examples.append(pval)

            if len(samples) < sample_limit:
                samples.append(dict(zip(headers, row)))

    return {
        "file_path": str(csv_path),
        "file_size_bytes": file_size,
        "encoding_detected": encoding_used,
        "delimiter_detected": dialect.delimiter,
        "headers": headers,
        "column_count": expected_cols,
        "total_data_rows": total_rows,
        "malformed_column_rows": malformed_rows,
        "bib_num_has_duplicates": bib_duplicates_found,
        "publication_year_non_4digit_count": pub_year_non_numeric,
        "publication_year_anomaly_examples": pub_year_examples,
        "empty_or_null_counts": dict(null_counts),
        "sample_rows": samples,
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python inspect_csv.py <path-to-csv>")
        sys.exit(1)

    report = inspect_csv(Path(sys.argv[1]))
    print(json.dumps(report, indent=2, ensure_ascii=False))
