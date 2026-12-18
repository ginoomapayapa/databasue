# Product Requirements Document (PRD)

## LIBRA – Library Indexing and Book Resource Access

**Document Status:** Draft Specification (Pending Actual 5 GB CSV Dataset Inspection & Hardware Verification)  
**Project Type:** Undergraduate Database Management System (DBMS) Final Project  
**Reference Catalog UX:** PUP University Library Online Public Access Catalog (`https://ils.pup.edu.ph/`)  
**Primary Dataset:** Seattle Library Collection Inventory Dataset (Kaggle / Data.gov)  

---

## 1. Executive Summary

**LIBRA (Library Indexing and Book Resource Access)** is a simplified, locally hosted Online Public Access Catalog (OPAC) and library search engine powered by **PostgreSQL**, **Python FastAPI**, and **Next.js / React**, packaged and orchestrated with **Docker** and **Docker Compose**. Inspired by the search experience of the Polytechnic University of the Philippines (PUP) University Library Koha catalog (`https://ils.pup.edu.ph/`), LIBRA enables library users to search, filter, sort, paginate, and inspect bibliographic and inventory records from the multi-gigabyte (~5 GB) Seattle Library Collection Inventory dataset across multiple physical computers on a Local Area Network (LAN).

Unlike a full Integrated Library System (ILS), LIBRA excludes circulation, borrowing, reservations, and patron account management. Instead, it is purpose-built to satisfy the core academic objective of a Database Management System course: **populating a relational database with a large dataset to observe baseline performance degradation, then applying disciplined, database-first optimization techniques without initially modifying application source code or logical table structure.**

All optimization experiments strictly follow the hierarchy:
**PostgreSQL Configuration & Administration -> Database Maintenance & Statistics -> Docker Resource & Storage Tuning -> Connection Pooling -> Database-Level Indexing -> SQL Query Optimization -> Application-Level Code Changes (Last Resort).**

---

## 2. Project Background

Academic and public libraries manage millions of bibliographic and item-level inventory rows. At small record counts, unindexed tables and default database configurations often appear fast enough, masking architectural and administrative bottlenecks. Once a database scales to tens of millions of rows (~5 GB of raw CSV data), naive sequential scans, default memory allocations, stale planner statistics, and unpooled concurrent connections cause severe latency spikes, high disk I/O, and CPU saturation.

The PUP University Library OPAC (`https://ils.pup.edu.ph/`) demonstrates an effective, search-first catalog layout: a prominent search bar, a field selector (e.g., Keyword, Title, Author, ISBN, Subject), faceted filtering, server-side pagination, and clear bibliographic display. LIBRA adopts this familiar OPAC search paradigm while narrowing functional scope to search, inventory inspection, bulk CSV ingestion, and systematic PostgreSQL performance engineering.

In the project repository, a reference code workbook ([CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx](file:///C:/Users/Mj/orca/workspaces/databasue/main-2/Dataset%20Sample/CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx)) is already present under `Dataset Sample/`, containing `ItemCollection` and `ItemType` lookup metadata (`CodeType`, `Code`, `Description`, `CollectionInventoryIncluded`, `FormatGroup`, `FormatSubgroup`, `CategoryGroup`, `CategorySubgroup`, `AgeGroup`). The full ~5 GB CSV dataset has not yet been placed in the repository and must be inspected prior to finalizing physical schema constraints.

---

## 3. Problem Statement

When a web-based library catalog operates over a multi-gigabyte collection inventory using default PostgreSQL settings and minimal indexing:

1. **Search Latency Degradation:** Text searches across `Title`, `Author`, `Subjects`, `ISBN`, and `BibNum` trigger full sequential table scans, causing multi-second or timed-out responses under multi-user access.
2. **Multi-Filter and Sorting Bottlenecks:** Combining inventory filters (`ItemType`, `ItemCollection`, `ItemLocation`, `PublicationYear`, `ReportDate`, `FloatingItem`) with `ORDER BY` and `OFFSET` pagination forces expensive sorts and disk spills when `work_mem` and indexes are unoptimized.
3. **Large-Scale Ingestion Risk:** Naive row-by-row inserts or loading a ~5 GB CSV file into backend application RAM causes out-of-memory (OOM) crashes, multi-hour import durations, or partial corruption of existing valid records.
4. **Concurrency Contention on a Single Host:** Multiple physical client computers querying the application simultaneously over a LAN compete for PostgreSQL worker processes, shared buffers, and connection slots inside constrained Docker containers.
5. **Misplaced Optimization Priorities:** Developers often rewrite application code prematurely instead of proving how PostgreSQL administration, configuration tuning, maintenance, pooling, and targeted indexing resolve bottlenecks at the database layer.

---

## 4. Project Objectives

| Objective ID | Objective | Measurable Outcome |
| :--- | :--- | :--- |
| **OBJ-01** | Build a simplified OPAC web application modeled on `https://ils.pup.edu.ph/`. | Users can search by field, combine filters, sort, paginate server-side, and inspect resource details. |
| **OBJ-02** | Ingest the ~5 GB Seattle Library Collection Inventory CSV safely without OOM failures. | Streaming/staging ingestion using PostgreSQL `COPY` completes with batch tracking, error logging, and rollback safety. |
| **OBJ-03** | Deploy a reproducible, local-only Docker infrastructure supporting multiple LAN computers. | One central Docker host serves Frontend, Backend, PostgreSQL, and admin tools; at least two separate physical client computers access the catalog over LAN. |
| **OBJ-04** | Establish a reproducible baseline benchmark on the populated database. | Query latencies (avg, median, p95), throughput (QPS), execution plans, and resource utilization are recorded across T1–T10 before tuning. |
| **OBJ-05** | Demonstrate database-first performance optimization without initial source code changes. | Documented improvements from PostgreSQL config tuning, `VACUUM ANALYZE`, Docker tuning, PgBouncer pooling, and database-level indexing under fair, repeatable test conditions. |

---

## 5. Project Scope

### 5.1 In-Scope Capabilities
- **Library User OPAC:** Prominent search bar, search-field selector (`All Fields / Keyword`, `Title`, `Author`, `ISBN`, `Subject`, `BibNum`), combined metadata filters, sorting, server-side pagination, and resource detail view.
- **Administrative Portal:** Separate authenticated interface for uploading large CSV files, previewing headers/sample rows, validating schema structure, executing append/replace imports, monitoring progress, viewing import history, inspecting rejected rows, and viewing basic database statistics.
- **Database Engineering & Operations:** Provisional PostgreSQL schema with staging and production tables, Docker Compose orchestration, persistent volumes, pgAdmin monitoring, optional PgBouncer connection pooling, and repeatable JMeter/k6 + `EXPLAIN (ANALYZE, BUFFERS)` benchmarking.
- **Multi-Computer LAN Access:** Central physical Docker host serving multiple physical LAN client/testing computers.

### 5.2 Scope Boundaries
- Inventory quantities (`ItemCount`) reflect historical snapshot counts at `ReportDate` and **do not** represent real-time borrowing availability.
- The system operates **100% locally** with zero cloud service dependencies.
- Application source code changes are explicitly deferred until database configuration, maintenance, pooling, and indexing optimizations have been evaluated.

---

## 6. Target Users and User Roles

| Role | Description | Authentication | Permitted Actions | Prohibited Actions |
| :--- | :--- | :--- | :--- | :--- |
| **Library User** | Students, faculty, researchers, and testers accessing the catalog over LAN. | None required (anonymous OPAC access). | Search catalog; select search fields; apply single/multiple filters; sort results; paginate server-side; view resource details. | Accessing admin routes; uploading CSVs; modifying, appending, or deleting database records; direct PostgreSQL access. |
| **Administrator** | Database administrator or project maintainer managing dataset ingestion and monitoring. | Required (separate Admin login backed by secure credentials/session). | Log into admin portal; upload/stage CSVs; preview headers & sample rows; validate files; trigger append/replace imports; monitor progress; view import history & failed rows; view DB size/table stats; access pgAdmin. | Bypassing import validation; altering production records directly via unauthenticated public endpoints. |

---

## 7. User Stories

| Story ID | Role | User Story | Priority |
| :--- | :--- | :--- | :--- |
| **US-01** | Library User | As a library user, I want to enter keywords in a prominent search bar and choose a specific field (`All Fields`, `Title`, `Author`, `ISBN`, `Subject`, `BibNum`) so that I can quickly locate relevant library resources. | Must Have |
| **US-02** | Library User | As a library user, I want to combine filters (`ItemType`, `ItemCollection`, `ItemLocation`, `PublicationYear`, `ReportDate`, `FloatingItem`) so that I can narrow millions of records down to matching items. | Must Have |
| **US-03** | Library User | As a library user, I want to sort results by `Title`, `Author`, `PublicationYear`, or `ItemCount` and navigate pages quickly so that I can browse results without downloading the whole dataset. | Must Have |
| **US-04** | Library User | As a library user, I want to open a resource detail view showing full bibliographic fields, inventory snapshot count, and `ReportDate` clarity so I understand what the library holds without mistaking `ItemCount` for live circulation status. | Must Have |
| **US-05** | Administrator | As an administrator, I want to log into a separate admin interface and upload a ~5 GB CSV file without crashing the server so that I can populate or update the database. | Must Have |
| **US-06** | Administrator | As an administrator, I want to preview CSV headers and sample rows, detect malformed records, and choose between controlled append or safe replacement so that bad uploads never corrupt existing valid records. | Must Have |
| **US-07** | Administrator | As an administrator, I want to track import progress, view past import batches, and inspect rejected rows so that I can audit data quality and prevent accidental duplicate imports. | Must Have |
| **US-08** | DBA / Tester | As a DBA/performance tester, I want to run repeatable multi-computer LAN benchmarks before and after PostgreSQL tuning and indexing so that I can prove performance gains quantitatively. | Must Have |

---

## 8. Functional Requirements

### 8.1 Library Search Engine
| ID | Requirement | Details |
| :--- | :--- | :--- |
| **FR-001** | Prominent Search Bar | The homepage shall feature a prominent OPAC search bar inspired by `https://ils.pup.edu.ph/` with an adjacent search-field dropdown and submit control. |
| **FR-002** | Search Field Selection | Users shall be able to search against `All Fields / Keyword`, `Title`, `Author`, `ISBN`, `Subject`, or `BibNum`. |
| **FR-003** | Database-Executed Search | All search queries shall be formulated by the FastAPI backend and executed directly in PostgreSQL using parameterized SQL; frontend full-dataset filtering is prohibited. |
| **FR-004** | Multivalued & Dirty Field Handling | Searching by `ISBN` or `Subject` shall account for records containing multiple values (e.g., delimited lists) once delimiter conventions are confirmed during dataset inspection. |

### 8.2 Filtering, Sorting, and Pagination
| ID | Requirement | Details |
| :--- | :--- | :--- |
| **FR-005** | Faceted Metadata Filters | Users shall be able to filter search results by `ItemType`, `ItemCollection`, `ItemLocation`, `PublicationYear`, `ReportDate`, and `FloatingItem`, subject to verified field availability/validity in the inspected CSV. |
| **FR-006** | Combined Filter Execution | Users shall be able to apply any combination of filters simultaneously alongside a search query, evaluated in PostgreSQL `WHERE` clauses. |
| **FR-007** | Server-Side Sorting | Users shall be able to sort results by `Title`, `Author`, `PublicationYear` (valid/parsed values), and `ItemCount`, in ascending or descending order, restricted to fields validated as meaningful in the actual dataset. |
| **FR-008** | Server-Side Pagination | Search endpoints shall return only the requested page slice (e.g., 20 or 25 records per page) along with pagination metadata. `OFFSET`/`LIMIT` shall be used initially; keyset pagination shall be evaluated only if deep-page performance measurements justify it without breaking page-jump UX. |

### 8.3 Search Result Presentation & Resource Details
| ID | Requirement | Details |
| :--- | :--- | :--- |
| **FR-009** | Result List Presentation | Search results shall display `Title`, `Author`, `ISBN`, `Publisher`, `PublicationYear`, `Subjects`, `ItemType`, `ItemCollection`, `ItemLocation`, `ItemCount`, and `ReportDate` (or clearly labeled summaries linking to full details). |
| **FR-010** | Resource Detail View | Selecting a record shall open a detail view displaying all preserved bibliographic and inventory fields, plus decoded descriptions for `ItemType` and `ItemCollection` where available. |
| **FR-011** | Snapshot Inventory Disclaimer | The UI shall explicitly label `ItemCount` and `ReportDate` as historical inventory snapshot quantities rather than real-time borrowing or shelf availability. |

### 8.4 Administration & CSV Ingestion
| ID | Requirement | Details |
| :--- | :--- | :--- |
| **FR-012** | Separate Admin Interface & Auth | Administrative routes and pages shall be isolated from the public OPAC and protected by administrator authentication. |
| **FR-013** | Streamed Large CSV Upload | The admin interface and backend shall accept ~5 GB CSV uploads via streaming/chunked transfer directly to a persistent staging volume without loading the entire file into RAM or creating redundant full-file copies. |
| **FR-014** | CSV Header & Row Preview | Before committing an import, the backend shall inspect and display file metadata (size, checksum, delimiter/encoding check), detected column headers, and a small sample (e.g., first 20–50 rows). |
| **FR-015** | Structural & Row Validation | The importer shall verify required column presence, detect malformed/mismatched column rows, handle null/empty/non-numeric values (such as dirty `PublicationYear`), and log rejected records rather than silently dropping data. |
| **FR-016** | Controlled Append & Replace Modes | Administrators shall explicitly choose between **Append** (adding new snapshot/inventory batches) and **Replace** (atomically replacing active dataset records only after staging and validation succeed, preserving existing valid records on any failure). |
| **FR-017** | Duplicate Import Prevention | The system shall compute a file hash (e.g., SHA-256 streamed during upload) and track imported files/batches to warn or block accidental duplicate re-imports unless explicitly overridden. |
| **FR-018** | Import Progress, History, & Error Reporting | Administrators shall be able to monitor active import phase/row progress, browse historical import batches (timestamp, mode, status, inserted/rejected counts, duration), and view/download rejected row details. |
| **FR-019** | Basic DB Statistics View | The admin dashboard shall display basic operational database metrics (total row count, database size, table/index sizes, last import status) without duplicating pgAdmin's full administration suite. |

---

## 9. Non-Functional Requirements

| ID | Category | Requirement | Target / Verification Basis |
| :--- | :--- | :--- | :--- |
| **NFR-001** | Performance | Search, filter, sort, and pagination operations shall execute server-side in PostgreSQL with measurable latency improvement from baseline to optimized phases. | Verified via `EXPLAIN (ANALYZE, BUFFERS)` and JMeter/k6 across T1–T10 (provisional improvement target pending baseline). |
| **NFR-002** | Performance | Concurrent searches from multiple LAN client computers (1, 5, 10, 20 virtual/physical users adjusted to host hardware) shall complete without connection exhaustion or unhandled timeouts. | Verified via multi-computer JMeter/k6 load tests. |
| **NFR-003** | Memory Efficiency | CSV upload and ingestion of a ~5 GB file shall stream in bounded memory without exceeding backend container RAM limits. | Verified via `docker stats` during T10 ingestion of the ~5 GB CSV. |
| **NFR-004** | Reliability | Failed or aborted replacement imports shall leave the previously active library dataset completely intact and queryable. | Verified via simulated failure injection during staging/validation prior to final commit. |
| **NFR-005** | Reliability | Database records and staged CSV files shall persist across container stops, restarts, recreations, and application updates. | Verified via `docker compose down && docker compose up -d` followed by row-count and query checks. |
| **NFR-006** | Security | PostgreSQL and PgBouncer ports shall not be exposed to ordinary LAN clients; only intended HTTP/admin ports shall be published with firewall controls. | Verified via port scan / LAN client connectivity tests (`psql` from Client 2 must fail; HTTP UI succeeds). |
| **NFR-007** | Security | All backend SQL queries shall use parameterized bindings; admin endpoints shall require authenticated authorization; secrets shall reside in environment files excluded from version control. | Verified via code review, negative auth tests (401/403), and SQL injection test payloads. |
| **NFR-008** | Maintainability | All services (Frontend, Backend, PostgreSQL, optional pgAdmin, optional PgBouncer) shall be defined declaratively in Docker Compose with pinned image tags and documented tuning/rollback procedures. | Verified by clean startup on host from repository configuration without manual host Python/Node/Postgres installs. |
| **NFR-009** | Deployment | The entire server stack shall run locally on one central physical host with zero cloud dependencies, serving separate physical client computers over LAN. | Verified by disconnecting internet access and executing searches from Computer 2 and Computer 3. |

---

## 10. Dataset Description and Data Dictionary

### 10.1 Primary Dataset Source & Inspection Status
- **Dataset:** Seattle Library Collection Inventory  
  - Kaggle Mirror: `https://www.kaggle.com/datasets/city-of-seattle/seattle-library-collection-inventory/data`  
  - Official Source: `https://catalog.data.gov/dataset/library-collection-inventory`  
  - Official Data Dictionary: `https://catalog.data.gov/dataset/integrated-library-system-ils-data-dictionary`
- **Current Inspection Status:** **PENDING.** The ~5 GB CSV file is not currently stored in the project workspace (`C:\Users\Mj\orca\workspaces\databasue\main-2`). Consequently, exact row counts, file size, column ordering, delimiter/quoting edge cases, null rates, and duplicate patterns are **not fabricated** here and **must be verified** in Phase 1 before finalizing schema types and constraints.
- **Verified Local Artifact:** `Dataset Sample/CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx` IS present in the repository. Inspection confirms two lookup sheets:
  - `ItemCollection` (430 rows including header)
  - `ItemType` (108 rows including header)
  - Columns present across both sheets: `CodeType`, `Code`, `Description`, `CollectionInventoryIncluded`, `FormatGroup`, `FormatSubgroup`, `CategoryGroup`, `CategorySubgroup`, `AgeGroup`.

### 10.2 Mandatory Pre-Schema CSV Inspection Checklist
Before creating production constraints or finalizing column types, a streaming inspection script must verify:
1. Exact CSV header names, casing, and column count (including whether extra/trailing columns exist).
2. Total record count and uncompressed byte size on disk.
3. CSV delimiter, quote character, escape behavior, and embedded newline handling.
4. Character encoding (UTF-8 vs. Latin-1/Windows-1252) and Unicode/special characters in `Title`, `Author`, and `Subjects`.
5. Uniqueness check: verify whether `(BibNum, ItemType, ItemCollection, ItemLocation, ReportDate)` or any column combination is unique—**do not assume `BibNum` uniquely identifies an inventory row**.
6. Value domain check for `PublicationYear` (e.g., ranges like `2015-2017`, `[2010]`, `c1998`, `?`, blanks, or text strings).
7. Delimiter structure and max length of multivalued `ISBN` and `Subjects` fields.
8. Null, empty-string, and malformed row counts, plus `ReportDate` date format(s) and `FloatingItem` values (e.g., `Floating`, blank, boolean-like strings).
9. `ItemCount` integer range and presence of zero/negative/non-integer values.

### 10.3 Provisional Data Dictionary (Pending CSV Verification)

| # | Candidate Field | Expected Meaning | Provisional PostgreSQL Type | Known Risks / Handling Notes |
| :- | :--- | :--- | :--- | :--- |
| 1 | `BibNum` | Bibliographic record identifier | `BIGINT` or `TEXT` (verify non-digits first) | **Not assumed unique.** Multiple inventory rows across locations/collections/dates can share a `BibNum`. |
| 2 | `Title` | Resource title | `TEXT` | May contain long strings, Unicode, punctuation, and missing values. |
| 3 | `Author` | Creator / author name(s) | `TEXT` | Frequently NULL/empty for periodicals, media, or corporate works; non-uniform formatting. |
| 4 | `ISBN` | One or more ISBNs | `TEXT` (and/or normalized/tokenized `TEXT[]` if justified) | Often multivalued (comma/space/semicolon-separated), may include ISBN-10, ISBN-13, or qualifiers. Preserve raw string. |
| 5 | `PublicationYear` | Original publication year string | `TEXT` (raw) + optional parsed `SMALLINT`/`INT` | **Not assumed numeric.** Preserve raw `TEXT`; derive parsed integer safely if valid 4-digit year exists. |
| 6 | `Publisher` | Publisher / imprint name | `TEXT` | High variability, trailing punctuation, NULLs. |
| 7 | `Subjects` | Subject headings | `TEXT` (or `TEXT[]` if consistently delimited) | Multivalued; critical for keyword and subject search. Preserve raw text. |
| 8 | `ItemType` | Material type code (e.g., `acbk`) | `TEXT` / `VARCHAR(32)` | Maps to `ItemType` sheet in `CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx`. |
| 9 | `ItemCollection` | Collection code (e.g., `caaero`) | `TEXT` / `VARCHAR(32)` | Maps to `ItemCollection` sheet in `CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx`. |
| 10 | `FloatingItem` | Whether item floats across branches | `TEXT` / `BOOLEAN` (verify actual values) | Confirm whether values are `'Floating'`/empty, `true`/`false`, or other codes before choosing `BOOLEAN`. |
| 11 | `ItemLocation` | Branch / shelf location code | `TEXT` / `VARCHAR(32)` | Categorical filter field. |
| 12 | `ReportDate` | Inventory snapshot date | `DATE` or `TIMESTAMP` (plus raw if mixed) | Represents historical inventory snapshot date, **not** live availability. |
| 13 | `ItemCount` | Count of items in that snapshot bucket | `INTEGER` | Represents snapshot inventory quantity, **not** live borrowable copies. |

---

## 11. Database Schema and Architecture

### 11.1 Why PostgreSQL Is Appropriate
PostgreSQL is selected as the sole database engine because it natively provides every capability required for LIBRA's workload and academic optimization experiments:
- **Index Diversity:** Supports **B-tree** (exact lookups, range filters, sorting), **GIN** (full-text `tsvector` and array/trigram indexing), and **`pg_trgm`** (trigram substring `ILIKE` and similarity matching).
- **Full-Text Search:** Built-in `tsvector`/`tsquery` tokenization and ranking without adding Elasticsearch or external search engines.
- **Execution Diagnostics:** `EXPLAIN (ANALYZE, BUFFERS)` exposes exact node timings, row estimation accuracy, sequential vs. index scans, and shared buffer hits/reads.
- **Rich System Catalogs:** `pg_stat_activity`, `pg_stat_database`, `pg_stat_user_tables`, `pg_stat_user_indexes`, and `pg_stat_statements` allow granular observability.
- **Parallel Query Execution & Memory Controls:** Tunable `shared_buffers`, `work_mem`, `maintenance_work_mem`, `max_worker_processes`, and parallel gather workers.
- **High-Speed Bulk Ingestion:** `COPY ... FROM STDIN` streams gigabytes of CSV data directly into staging tables with minimal overhead.
- **Connection Pooling Compatibility:** Integrates cleanly with **PgBouncer** without modifying application SQL.

### 11.2 Logical Schema Design (Provisional Pending CSV Inspection)
To support safe ~5 GB ingestion and stable benchmarking, LIBRA separates **staging**, **active inventory**, **code lookups**, **import auditing**, and **admin users**:

1. **`inventory_staging` (Unlogged or Truncated Staging Table)**
   - Holds raw `TEXT` columns matching the 13 CSV headers plus `batch_id BIGINT` and `raw_line_no BIGINT`.
   - Using all-`TEXT` staging columns guarantees `COPY FROM STDIN` does not abort mid-file on dirty values (e.g., malformed `PublicationYear`).
2. **`library_inventory` (Finalized / Active Inventory Table)**
   - `id BIGSERIAL PRIMARY KEY` (surrogate key, because `BibNum` cannot be assumed unique).
   - `batch_id BIGINT NOT NULL REFERENCES import_batches(id)` (supports controlled append and rollback/replacement).
   - `bib_num BIGINT` or `TEXT` (pending CSV check; indexed only when optimization phase begins, except PK).
   - `title TEXT`, `author TEXT`, `isbn_raw TEXT`, `publication_year_raw TEXT`, `publication_year_num SMALLINT`, `publisher TEXT`, `subjects_raw TEXT`, `item_type VARCHAR(32)`, `item_collection VARCHAR(32)`, `floating_item TEXT`, `item_location VARCHAR(32)`, `report_date DATE`, `item_count INTEGER`.
   - **Denormalization Rationale:** Keeping the 13 Seattle inventory attributes in a single flat `library_inventory` table avoids expensive multi-table joins on ~5 GB of snapshot rows during initial baseline tests and reflects the native CSV grain. Lookup tables (`item_type_codes`, `item_collection_codes`) loaded from `CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx` can be joined lightly on resource-detail views or used to populate filter dropdown labels without altering `library_inventory`.
3. **`item_type_codes` & `item_collection_codes` (Reference Lookup Tables)**
   - `code VARCHAR(32) PRIMARY KEY`, `description TEXT`, `included_in_inventory BOOLEAN`, `format_group TEXT`, `format_subgroup TEXT`, `category_group TEXT`, `category_subgroup TEXT`, `age_group TEXT`.
4. **`import_batches` (Import History & Duplicate Guard)**
   - `id BIGSERIAL PRIMARY KEY`, `filename TEXT`, `file_size_bytes BIGINT`, `file_sha256 CHAR(64)`, `import_mode VARCHAR(16)` (`APPEND` / `REPLACE`), `status VARCHAR(24)` (`UPLOADED`, `VALIDATING`, `STAGING`, `COMMITTING`, `COMPLETED`, `FAILED`), `total_rows BIGINT`, `inserted_rows BIGINT`, `rejected_rows BIGINT`, `started_at TIMESTAMPTZ`, `completed_at TIMESTAMPTZ`, `error_summary TEXT`, `initiated_by BIGINT`.
   - Partial unique index on `(file_sha256)` where `status = 'COMPLETED'` prevents accidental duplicate imports unless explicitly overridden.
5. **`import_rejected_records` (Failed Row Audit Log)**
   - `id BIGSERIAL PRIMARY KEY`, `batch_id BIGINT REFERENCES import_batches(id)`, `line_number BIGINT`, `raw_payload TEXT`, `rejection_reason TEXT`, `created_at TIMESTAMPTZ`.
6. **`admin_users`**
   - `id BIGSERIAL PRIMARY KEY`, `username VARCHAR(64) UNIQUE NOT NULL`, `password_hash TEXT NOT NULL`, `is_active BOOLEAN DEFAULT TRUE`, `created_at TIMESTAMPTZ`.

### 11.3 Controlled Replacement Pattern
For `REPLACE` mode without corrupting live data:
- Stage and validate the new CSV in `inventory_staging` while `library_inventory` continues serving queries.
- Within a single database transaction (or atomic table-swap pattern if downtime-free replacement of full ~5 GB dataset is needed):
  - Option A (Transactional Swap): Load validated rows into a shadow table `library_inventory_next`, commit, then `BEGIN; ALTER TABLE library_inventory RENAME TO library_inventory_old; ALTER TABLE library_inventory_next RENAME TO library_inventory; COMMIT;` and drop old table after verification.
  - Option B (Batch Delete + Insert in Transaction): Suitable for smaller refreshes, slower on 5 GB due to WAL/dead tuples.
  - **Recommended:** Option A (`library_inventory_next` atomic rename) for ~5 GB full replacements because it preserves the active dataset if any validation or disk failure occurs prior to swap and minimizes dead-tuple bloat. (Note: must recreate/transfer expected indexes and permissions cleanly if used.)

### 11.4 Logical Schema Changes vs. Physical Database Optimization
| Category | Definition | Examples in LIBRA | Allowed During Initial Optimization? |
| :--- | :--- | :--- | :--- |
| **Logical Schema Changes** | Altering tables, columns, data types, normalization, relationships, or adding materialized columns that change table structure. | Splitting `Subjects` into a join table; changing `BibNum` type; adding a stored `tsvector` column. | **NO (Deferred).** Schema remains frozen from Phase 1 baseline through Phase 5. |
| **Physical Database Optimization** | Tuning engine settings, storage, memory, maintenance, pooling, and adding non-structural indexes. | Tuning `shared_buffers`, `work_mem`, `VACUUM ANALYZE`, Docker memory/CPU, PgBouncer, B-tree/GIN/expression/trigram indexes. | **YES (Prioritized).** Primary focus of Phases 2–5. |

---

## 12. Application Architecture

### 12.1 Component Responsibilities
- **Frontend (`Next.js / React`):**
  - Renders PUP-inspired OPAC homepage, search results, resource details, and separate `/admin` routes.
  - Sends REST API requests to FastAPI (`GET /api/v1/search`, `GET /api/v1/filters`, `GET /api/v1/resources/{id}`, `POST /api/v1/admin/login`, `POST /api/v1/admin/imports/upload`, etc.).
  - Never holds full dataset state; relies exclusively on backend pagination and filter options.
- **Backend (`Python FastAPI`):**
  - Validates query parameters (search field enum, filter params, sort whitelist, page size caps).
  - Executes parameterized SQL against PostgreSQL via `psycopg` (v3) or `asyncpg` (using `COPY` streaming for ingestion).
  - Streams multipart/chunked CSV uploads directly to the staging volume with running SHA-256 computation.
  - Orchestrates background import jobs (inspection -> staging `COPY` -> validation -> commit/swap -> logging).
- **Database (`PostgreSQL`):**
  - Executes search, filter, sort, pagination, and bulk `COPY` operations.

### 12.2 Overall System Architecture Diagram
```mermaid
flowchart TB
    subgraph ClientPCs["Physical Computers 2 and 3 (LAN Clients)"]
        Browser["Web Browser (OPAC & Admin UI)"]
        LoadGen["Load Testing Tool (JMeter / k6)"]
    end

    subgraph HostPC["Physical Computer 1 (Central Docker Host)"]
        subgraph DockerNet["Internal Docker Bridge Network (libra_net)"]
            FE["Container: libra-frontend (Next.js / React)"]
            BE["Container: libra-backend (Python FastAPI)"]
            Pool["Optional Container: libra-pgbouncer (Phase 4)"]
            DB["Container: libra-postgres (PostgreSQL)"]
            AdminUI["Optional Container: libra-pgadmin (pgAdmin)"]
        end
        subgraph HostStorage["Host Persistent Storage"]
            DBVol["Volume: pgdata (Database Files)"]
            StageVol["Volume: csv_staging (Uploaded CSVs)"]
            BackupVol["Volume: pg_backups (Dump / Recovery)"]
        end
    end

    Browser -->|"HTTP LAN (Port 3000)"| FE
    LoadGen -->|"HTTP / API LAN"| FE
    LoadGen -->|"Direct API Benchmark (if enabled)"| BE
    FE -->|"Internal HTTP (libra-backend:8000)"| BE
    BE -->|"SQL / COPY (libra-postgres:5432 or libra-pgbouncer:6432)"| Pool
    Pool -->|"Pooled Connections"| DB
    BE -.->|"Direct Baseline Connection (Pre-PgBouncer)"| DB
    AdminUI -->|"DB Monitoring (Host/Admin Only)"| DB
    DB --- DBVol
    BE --- StageVol
    DB --- BackupVol
```

### 12.3 Library Search Workflow Diagram
```mermaid
sequenceDiagram
    actor User as Library User (LAN Client Browser)
    participant FE as Container: libra-frontend (Next.js)
    participant BE as Container: libra-backend (FastAPI)
    participant DB as Container: libra-postgres (PostgreSQL)

    User->>FE: Enter query, select field, filters, sort, page
    FE->>BE: GET /api/v1/search?q=...&field=...&filters=...&sort=...&page=1
    BE->>BE: Validate inputs & sort column whitelist
    BE->>DB: Execute parameterized SQL (WHERE + ORDER BY + LIMIT/OFFSET)
    DB-->>BE: Return page rows + count/has_next
    BE-->>FE: JSON response (items, pagination metadata, snapshot disclaimer)
    FE-->>User: Render formatted search results
```

---

## 13. Docker and Containerization Architecture

### 13.1 Service Inventory & Pinned Image Strategy
All container images must use pinned, compatible major/minor versions (never unpinned `:latest` tags) verified at build time:

| Service Name | Container Name | Base Image (Pinned Example) | Internal Port | Published Host Port | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `frontend` | `libra-frontend` | `node:20-alpine` (multi-stage build) | `3000` | `3000:3000` | OPAC & Admin React/Next.js UI |
| `backend` | `libra-backend` | `python:3.12-slim` | `8000` | `127.0.0.1:8000:8000` (or internal only via Next.js proxy; publish LAN port only if load tester hits API directly) | FastAPI REST API & streaming CSV importer |
| `postgres` | `libra-postgres` | `postgres:16-alpine` (or `postgres:16`) | `5432` | **Not published to LAN** (`127.0.0.1:5432:5432` optional for local host DBA only) | Primary relational database |
| `pgadmin` | `libra-pgadmin` | `dpage/pgadmin4:8` (pinned version) | `80` | `127.0.0.1:5050:80` (host-local admin access) | Optional DBA GUI & query inspection |
| `pgbouncer` | `libra-pgbouncer` | `edoburu/pgbouncer:v1.22.1-p0` (verify exact tag) | `6432` | **Not published** (internal Docker network only) | Optional Phase 4 connection pooler (Docker Compose profile `pooling`) |

### 13.2 Docker Container Architecture Diagram
```mermaid
flowchart LR
    subgraph PhysicalHost["Physical Computer 1: Central Docker Host"]
        LANPort["Host NIC Port 3000 (LAN Accessible)"]
        AdminPort["Host Loopback 127.0.0.1:5050 (Admin Only)"]

        subgraph DockerEngine["Docker Engine + Compose Network: libra_internal"]
            FE["libra-frontend (Next.js :3000)"]
            BE["libra-backend (FastAPI :8000)"]
            PGB["libra-pgbouncer (:6432) [Optional Profile]"]
            PG["libra-postgres (PostgreSQL :5432)"]
            PGA["libra-pgadmin (:80) [Optional Profile]"]
        end

        V1[("pgdata Volume")]
        V2[("csv_staging Volume")]
        V3[("csv_tmp / OS Temp")]
        V4[("pg_backups Host Bind")]
    end

    LANPort --> FE
    AdminPort --> PGA
    FE -->|"http://libra-backend:8000"| BE
    BE -->|"postgres://libra-postgres:5432"| PG
    BE -.->|"postgres://libra-pgbouncer:6432 (Phase 4)"| PGB
    PGB -.-> PG
    PGA -->|"libra-postgres:5432"| PG
    PG --- V1
    BE --- V2
    BE --- V3
    PG --- V4
```

### 13.3 Docker Compose Configuration Specifications
- **Service Dependencies & Health Checks:**
  - `postgres`: `pg_isready -U $POSTGRES_USER -d $POSTGRES_DB` every 10s.
  - `backend`: `depends_on: postgres: condition: service_healthy`; healthcheck `GET /api/v1/health`.
  - `frontend`: `depends_on: backend: condition: service_healthy`.
- **Environment Variables:** Stored in `.env` (gitignored) with `.env.example` committed. Includes `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL` (using service hostname `postgres` or `pgbouncer`), `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `JWT_SECRET`, `CSV_STAGING_DIR=/data/staging`, `MAX_UPLOAD_GB`.
- **Restart Policy:** `unless-stopped` for core services (`postgres`, `backend`, `frontend`).
- **Internal Networking:** Dedicated bridge network (`libra_internal`). Services resolve each other by Docker Compose service name (`postgres`, `backend`, `pgbouncer`), never `localhost`.

### 13.4 Persistent Storage & Storage Separation
| Storage Category | Docker Mechanism | Container Mount | Lifecycle & Purpose |
| :--- | :--- | :--- | :--- |
| **Database Storage Volume** | Named volume `libra_pgdata` (on fastest available host SSD/NVMe) | `/var/lib/postgresql/data` | Persists tables, indexes, WAL, and stats across container restarts/recreations. |
| **CSV Upload Staging Volume** | Named volume or host bind `./data/staging` | `/data/staging` (in `backend`) | Holds uploaded ~5 GB CSV files during inspection, validation, and `COPY` ingestion; deleted or archived post-import per retention policy. |
| **Backup Storage** | Separate host directory `./data/backups` | `/backups` (in `postgres` / host scripts) | Stores `pg_dump` / `pg_basebackup` snapshots before destructive replacements or major tuning experiments. |
| **Temporary Files** | Container `/tmp` or dedicated scratch volume | `/tmp` | Small transient upload chunks or sort temp space; must NOT silently duplicate the full 5 GB CSV. |

### 13.5 Container Resource Management
- Host OS overhead (Windows/Docker Desktop WSL2 VM or Linux host OS) must retain sufficient RAM (typically at least 2–4 GB reserved for OS + WSL2 overhead).
- `deploy.resources.limits` (or Compose `mem_limit` / `cpus`) must explicitly bound `postgres`, `backend`, and `frontend` so PostgreSQL's `shared_buffers` + `work_mem` + backend streaming buffers cannot trigger host OOM kills.
- Final container memory/CPU limits and PostgreSQL memory parameters remain **hardware-dependent** until Computer 1's actual RAM, CPU cores, and disk type (NVMe/SSD/HDD) are documented.

---

## 14. Multi-Computer LAN Architecture

### 14.1 Physical Machine Roles
Docker containers run on **one physical computer** and are **not** counted as separate physical computers. The multi-computer requirement is satisfied using at least three physical machines on the same LAN subnet:

| Physical Machine | Role | Software Required | Responsibilities |
| :--- | :--- | :--- | :--- |
| **Computer 1: Central Docker Host** | Application & Database Server Host | Docker Engine, Docker Compose, Host OS Firewall config | Hosts `libra-frontend`, `libra-backend`, `libra-postgres`, optional `pgAdmin` and `PgBouncer`; stores ~5 GB dataset & volumes; executes tuning & monitoring. |
| **Computer 2: Library Client** | Ordinary OPAC User Station | Modern Web Browser (Chrome/Edge/Firefox) | Connects to `http://<HOST_LAN_IP>:3000` (e.g., illustrative `http://192.168.1.100:3000`); runs searches, filters, sorting, pagination, resource view. |
| **Computer 3: Additional Client / Testing Computer** | Concurrent User & Load Test Station | Web Browser + Apache JMeter or k6 | Simulates concurrent OPAC users over LAN; executes repeatable multi-user benchmark suites against Computer 1. |

*(Additional physical client computers may join the same LAN URL without installing Python, Node.js, or PostgreSQL.)*

### 14.2 Multi-Computer LAN Topology Diagram
```mermaid
flowchart TB
    subgraph LAN["Local Area Network (Switch / Router - e.g., 192.168.1.0/24)"]
        Router["LAN Router / Switch"]

        subgraph PC1["Physical Computer 1: Central Docker Host (Illustrative IP: 192.168.1.100)"]
            FW["Host Firewall (Allow TCP 3000 from LAN; Block 5432 from LAN)"]
            subgraph Docker["Docker Engine (Internal Network: libra_internal)"]
                FE["Container: libra-frontend (:3000)"]
                BE["Container: libra-backend (:8000)"]
                PG["Container: libra-postgres (:5432)"]
            end
            FW --> FE
            FE -->|"Docker DNS: libra-backend:8000"| BE
            BE -->|"Docker DNS: libra-postgres:5432"| PG
        end

        subgraph PC2["Physical Computer 2: Library Client (e.g., 192.168.1.101)"]
            B2["Web Browser -> http://192.168.1.100:3000"]
        end

        subgraph PC3["Physical Computer 3: Client / Load Tester (e.g., 192.168.1.102)"]
            B3["Web Browser + JMeter / k6"]
        end
    end

    B2 <-->|"HTTP over LAN"| Router
    B3 <-->|"HTTP / Concurrent Load over LAN"| Router
    Router <-->|"TCP Port 3000 Only"| FW
```

### 14.3 LAN Configuration & Isolation Rules
- **Illustrative URL:** `http://192.168.1.100:3000` (actual IP depends on the deployment LAN DHCP/static IP assignment; assign a static IP or DHCP reservation to Computer 1).
- **API Routing:** Next.js proxies `/api/*` requests server-side inside `libra_internal` to `http://backend:8000` (or CORS + explicit API port if benchmarking backend directly) so clients only need access to port `3000`.
- **Database Isolation:** Port `5432` (PostgreSQL) and `6432` (PgBouncer) are **never** published to `0.0.0.0` on the LAN. Ordinary LAN clients cannot connect directly to PostgreSQL.
- **Firewall (Computer 1):** Allow inbound TCP `3000` on Private/LAN profile only; deny inbound `5432`, `6432`, and `5050` from external LAN hosts.

### 14.4 Academic Requirement Consideration (Physical Separation Note)
Running Frontend, Backend, and PostgreSQL as separate containers on **Computer 1** while serving **Computer 2** and **Computer 3** over LAN satisfies multi-computer networked client-server operation. However, if the course instructor explicitly mandates that the **Application Server** and **Database Server** themselves reside on two separate physical computers, `libra-postgres` can be moved to a second physical Docker host with minimal configuration change (`DATABASE_URL` pointing to the DB host's LAN IP and firewall restricting port `5432` solely to the App host's IP). The current single-server-host + multi-client architecture will **not** be altered unless explicitly required by the instructor.

---

## 15. CSV Upload and Data Ingestion Workflow

### 15.1 Ingestion Constraints for ~5 GB Files
- **Zero Full-File RAM Buffering:** FastAPI must stream incoming HTTP upload bytes in fixed chunks (e.g., 1–8 MB) directly to `/data/staging/<batch_uuid>.csv` while computing SHA-256 incrementally.
- **No Unnecessary Duplication:** Only one staged copy exists in `csv_staging` during import; once ingestion completes and is verified, the staged file may be retained briefly or purged per admin retention settings.
- **Disk Capacity Requirement:** Computer 1 must maintain sufficient free disk space for: raw ~5 GB CSV in staging + PostgreSQL table data + WAL during load + indexes (typically **3x–5x raw CSV size**, i.e., ~20–30 GB free minimum, to be verified once actual CSV size and index footprint are measured).

### 15.2 CSV Upload and Ingestion Workflow Diagram
```mermaid
flowchart TD
    Start["Admin Uploads CSV via UI"] --> Stream["1. Stream Upload in Chunks to Staging Volume + Compute SHA-256"]
    Stream --> DupCheck{"2. Duplicate SHA-256 in Completed Batches?"}
    DupCheck -->|"Yes (No Override)"| RejectDup["Reject Upload & Warn Admin"]
    DupCheck -->|"No / Override"| Inspect["3. Inspect Headers, Delimiter, Encoding & Preview Sample Rows"]
    Inspect --> ModeSelect["4. Admin Selects Mode: APPEND or REPLACE & Confirms"]
    ModeSelect --> CopyStage["5. Stream File via PostgreSQL COPY FROM STDIN into inventory_staging"]
    CopyStage --> Validate["6. Batch SQL Validation & Type Casting Checks"]
    Validate -->|"Malformed Rows Found"| LogErr["Log Invalid Rows to import_rejected_records"]
    Validate -->|"Valid Rows Ready"| CommitBranch{"7. Import Mode?"}
    LogErr --> CommitBranch
    CommitBranch -->|"APPEND"| AppendTx["Insert Validated Rows into library_inventory (Single/Chunked Tx)"]
    CommitBranch -->|"REPLACE"| ReplaceTx["Populate library_inventory_next & Atomic Table Rename Swap"]
    AppendTx -->|"Success"| Analyze["8. Run ANALYZE & Update import_batches Status = COMPLETED"]
    ReplaceTx -->|"Success"| Analyze
    AppendTx -->|"Failure"| Rollback["9. Rollback Transaction - Existing Valid Data Preserved"]
    ReplaceTx -->|"Failure"| Rollback
    Rollback --> LogFail["Mark import_batches Status = FAILED & Surface Error"]
```

### 15.3 Append vs. Replace vs. Duplicate Handling
- **Duplicate Guard:** Prevents accidental re-upload of an identical CSV (`file_sha256` match) unless the admin explicitly checks "Allow re-import".
- **Append Mode:** Inserts newly validated rows tagged with the new `batch_id`. Appropriate when adding a new `ReportDate` snapshot alongside historical snapshots.
- **Replace Mode:** Builds the replacement dataset in isolation (`library_inventory_next` or staged batch) and swaps atomically only after validation passes. If any error occurs mid-import, the existing `library_inventory` table remains untouched.

---

## 16. Database Performance Optimization Strategy

This section is the core academic deliverable of LIBRA. Optimizations **must** follow the strict priority order below, evaluating one phase at a time with fair before/after benchmarks.

### 16.1 Database Optimization Workflow Diagram
```mermaid
flowchart TD
    P1["Phase 1: Baseline (Minimal Indexes, Default Config, Measure T1-T10)"] --> P2["Phase 2: PostgreSQL Configuration Tuning (No Code/Schema Changes)"]
    P2 --> Eval2{"Re-test T1-T10 & Compare"}
    Eval2 --> P3["Phase 3: Database Maintenance & Statistics (VACUUM ANALYZE)"]
    P3 --> Eval3{"Re-test T1-T10 & Compare"}
    Eval3 --> P4["Phase 4: Docker Resource Tuning & Optional PgBouncer Pooling"]
    P4 --> Eval4{"Re-test Concurrent Load T9 & Compare"}
    Eval4 --> P5["Phase 5: Database-Level Indexing (B-tree, GIN, pg_trgm, Composite, Partial)"]
    P5 --> Eval5{"Inspect EXPLAIN ANALYZE & Re-test T1-T10"}
    Eval5 --> Gate{"Target Acceptable?"}
    Gate -->|"Yes"| Done["Document Final DB-First Results"]
    Gate -->|"No (Last Resort Only)"| P6["Phase 6: SQL Query & Application Code Optimization"]
```

### 16.2 Phase 1: Baseline Performance
- Ingest the full Seattle Library CSV into `library_inventory` using minimal integrity structures (`PRIMARY KEY (id)`, `FOREIGN KEY (batch_id)` only—**no search indexes yet**).
- Record initial metrics before any tuning: database size (`pg_database_size`), table/TOAST size (`pg_total_relation_size`), index sizes, default `postgresql.conf` / `SHOW ALL` settings, and T1–T10 cold-cache and warm-cache timings + `EXPLAIN (ANALYZE, BUFFERS)`.

### 16.3 Phase 2: PostgreSQL Configuration Tuning (No Code or Schema Changes)
Exact numeric values **must not** be hardcoded blindly; they must be calculated from Computer 1's verified RAM, CPU cores, storage speed, Docker container limits, and expected concurrency.

| Parameter | Purpose | Performance Impact | Tuning Procedure | Hardware Dependencies | Risks & Trade-Offs | How to Measure | Rollback Approach |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`shared_buffers`** | Dedicated PostgreSQL shared memory buffer pool caching table/index pages. | Reduces physical disk reads on repeated queries. | Start near ~25% of **PostgreSQL container RAM limit** (never full host RAM); benchmark incrementally. | Container RAM limit, host OS RAM, storage IOPS. | Too high starves OS page cache & triggers container OOM; requires restart. | `pg_stat_database` cache hit ratio; `BUFFERS` (`shared hit` vs `read`). | Revert parameter in `postgresql.conf` / Compose command and restart container. |
| **`effective_cache_size`** | **Planner cost estimate only** (NOT allocated memory) of total RAM available to OS cache + `shared_buffers`. | Encourages planner to favor index scans over sequential scans when data likely fits in cache. | Set to ~50%–75% of PostgreSQL container/host RAM available for caching; reload config. | Available container & host OS RAM. | Setting too high misleads planner into choosing expensive random index I/O on cold disks. | Compare `EXPLAIN` plan choices before/after (`Seq Scan` vs `Index Scan`). | Reset to default (`4GB`) and `SELECT pg_reload_conf()`. |
| **`work_mem`** | Memory allocated **per sort/hash operation per query node per concurrent session**. | Prevents large `ORDER BY`, `DISTINCT`, and hash joins from spilling temp files to disk. | Start conservatively (e.g., 16–64 MB based on `container_RAM / (max_connections * avg_ops)`). | Container RAM, `max_connections`, concurrent user count. | **High OOM risk:** A single complex query with 4 sort/hash nodes across 20 sessions can allocate `20 * 4 * work_mem`. | `EXPLAIN (ANALYZE, BUFFERS)` (`Sort Method: quicksort Memory` vs `external merge Disk`); `temp_bytes` in `pg_stat_database`. | Reset to `4MB` and reload (`pg_reload_conf()`). |
| **`maintenance_work_mem`** | Memory for `VACUUM`, `CREATE INDEX`, and `ALTER TABLE`. | Dramatically speeds up Phase 5 `CREATE INDEX` and Phase 3 `VACUUM` on ~5 GB tables. | Increase temporarily or moderately (e.g., 256 MB–1 GB within container RAM headroom) during maintenance/indexing. | Container RAM limit. | Only a few maintenance workers run concurrently, but exceeding container limit causes OOM during index builds. | Time to build GIN/B-tree indexes and `VACUUM` duration. | Reset to `64MB` and reload. |
| **`max_connections`** | Maximum concurrent client connections PostgreSQL accepts. | Limits per-backend process memory overhead and lock contention. | Keep low/realistic (e.g., 50–100); lower further if PgBouncer is enabled. | CPU cores, container RAM. | Setting too high (e.g., 500) wastes RAM and causes context-switch thrashing. | `pg_stat_activity` active/idle connection counts; JMeter error rate. | Revert in `postgresql.conf` and restart `postgres`. |
| **`max_worker_processes` / `max_parallel_workers` / `max_parallel_workers_per_gather`** | Controls background workers and parallel query execution for large scans/sorts. | Cuts latency of baseline sequential scans and multi-million-row aggregations. | Align `max_parallel_workers` <= allocated Docker CPUs; set `per_gather` to 2–4 depending on CPU cores & concurrency. | Docker CPU limit & physical cores. | High `per_gather` under 20 concurrent users can exhaust CPU cores and hurt tail latency. | `EXPLAIN ANALYZE` (`Workers Planned` / `Workers Launched`) & CPU usage (`docker stats`). | Set `max_parallel_workers_per_gather = 0` or default `2` and reload. |
| **`random_page_cost` & `effective_io_concurrency`** | Planner I/O cost assumption for random vs. sequential reads & async prefetch depth. | On SSD/NVMe, lowering `random_page_cost` (default 4.0 -> ~1.1–1.5) makes planner accurately pick index scans. | Verify host storage is SSD/NVMe before lowering; keep higher (~3.0–4.0) if HDD. | Disk type (NVMe/SSD vs HDD). | Lowering on a slow HDD causes bad index-scan plans worse than sequential scans. | `EXPLAIN (ANALYZE, BUFFERS)` execution time & scan method. | Reset to `4.0` / `1` and reload. |
| **Checkpoint & WAL (`checkpoint_timeout`, `max_wal_size`, `wal_buffers`)** | Controls how often dirty pages flush to disk and WAL volume capacity. | Reduces I/O stalls during ~5 GB bulk `COPY` and index creation. | Increase `max_wal_size` and `checkpoint_timeout` moderately during bulk loads while staying within disk budget. | Disk write throughput & free disk space. | Longer checkpoint intervals increase crash recovery time and peak WAL disk usage. | `pg_stat_bgwriter` / `pg_stat_checkpointer` & T10 CSV import duration. | Revert to defaults (`1GB`, `5min`) and reload. |
| **Autovacuum (`autovacuum_vacuum_scale_factor`, `autovacuum_analyze_scale_factor`)** | Automates dead-tuple cleanup and statistics refreshes. | Prevents stale plans and table bloat after batch appends/deletes. | Lower scale factors slightly on huge tables so vacuum/analyze triggers before millions of dead rows accumulate. | Disk I/O headroom. | Too aggressive autovacuum consumes I/O during concurrent user searches. | `n_dead_tup` and `last_autovacuum` in `pg_stat_user_tables`. | Revert scale factors to `0.2`/`0.1` and reload. |

### 16.4 Phase 3: Database Maintenance and Statistics
- Run `VACUUM ANALYZE library_inventory;` after initial ingestion and after any batch append/replace.
- Explain & monitor:
  - **`VACUUM`:** Reclaims space from dead tuples (`n_dead_tup`) and updates visibility maps (enabling index-only scans).
  - **`ANALYZE`:** Collects column histograms, most-common values, and distinct-value estimates in `pg_statistic` so PostgreSQL picks accurate join/filter selectivity and avoids catastrophic misestimates.
  - Monitor `seq_scan` vs `idx_scan`, `heap_blks_hit` vs `heap_blks_read`, dead tuples, and long-running queries via system views.

### 16.5 Phase 4: Docker Resource Tuning & Connection Pooling (PgBouncer)
- Tune Docker CPU/memory limits in tandem with `postgresql.conf` (and WSL2 `.wslconfig` if hosting on Windows).
- Evaluate **PgBouncer** (introduced in Phase 4 without changing application SQL):
  - **Connection Overhead:** Each direct PostgreSQL connection forks a backend OS process (~5–15 MB+ RAM + authentication/TLS/cache setup).
  - **Pooling Modes:** Evaluate `transaction` pooling (recommended for stateless FastAPI REST queries—maximizes server connection reuse) vs. `session` pooling (required only if session-level prepared statements or temp tables break transaction pooling).
  - **Pool Sizing:** Keep server-side `default_pool_size` compact (aligned with CPU cores and disk concurrency, e.g., 10–25) while allowing larger client-side `max_client_conn` (e.g., 100+).
  - **Fair Expectation:** PgBouncer primarily improves **concurrent throughput and connection overhead** under multi-user load (T9); it will **not** speed up a single-user cold sequential scan on an unindexed table.

### 16.6 Phase 5: Database-Level Indexing (Zero Logical Schema Change)
Indexes are added **only after** analyzing `EXPLAIN (ANALYZE, BUFFERS)` plans for T1–T8. **Never automatically index every column.**

| Index Type | Candidate Target (Pending Query Plan Verification) | Query Pattern Served | Write / Storage Trade-Off |
| :--- | :--- | :--- | :--- |
| **B-tree** | `bib_num`, `report_date`, `publication_year_num` | Exact `BibNum` lookups (T1), equality/range filters, `ORDER BY` sorting (T7). | Fast updates, moderate disk size; speeds up point lookups & pre-sorted retrieval. |
| **Composite B-tree** | Common filter pairs, e.g., `(item_location, item_type)` or `(item_collection, report_date)` | Combined filter queries (T6) where single-column indexes intersect inefficiently. | Larger index size; helpful only when query predicates match leading columns. |
| **GIN (Full-Text Search)** | Expression index `USING GIN (to_tsvector('simple', coalesce(title, '')))` or `subjects_raw` / combined search expression | Keyword, Title (T2), Subject (T5) word-level searches **without** adding a new table column. | Significant index build time (`maintenance_work_mem`), larger disk footprint, slower bulk inserts. |
| **GIN (`pg_trgm`)** | `gin_trgm_ops` on `title`, `author`, `isbn_raw` | Substring (`ILIKE '%term%'`) and similarity matching for Title (T2), Author (T3), partial ISBN (T4). | Largest index footprint and slowest write/import overhead; justify via `EXPLAIN` before keeping. |
| **Partial Index** | E.g., rows where `publication_year_num IS NOT NULL` or latest `report_date` | Queries filtering specifically on populated or current-snapshot subsets. | Smaller disk footprint and faster maintenance than full-table indexes. |

### 16.7 Phase 6: Application-Level Optimization (Last Resort Only)
**Explicitly requires application source code changes** and is executed **only** after Phases 2–5 are documented:
1. **SQL Query Restructuring:** Replacing slow `OR` across unrelated columns with `UNION ALL`, separating total `COUNT(*)` estimates from data queries (or caching filter facet counts), or switching deep `OFFSET` pagination to **keyset (cursor) pagination**.
2. **Application-Level Caching:** Caching static filter dropdown lists (`ItemType`, `ItemCollection`, `ItemLocation`) or repeated identical search pages in FastAPI memory.
3. **API & Frontend Optimization:** Debouncing search input, trimming unused JSON payload fields, and reducing redundant client requests.

---

## 17. Database Monitoring and Administration

LIBRA avoids building a bloated custom monitoring dashboard, relying instead on **pgAdmin**, **PostgreSQL system views**, and **Docker monitoring**:

| Metric / Signal | Source | Native PostgreSQL vs. External Tool |
| :--- | :--- | :--- |
| Running queries, locks, wait events, active connections | `pg_stat_activity` | PostgreSQL built-in |
| Cache hit ratio, commits/rollbacks, temp bytes spilled | `pg_stat_database` | PostgreSQL built-in |
| Sequential scans, index scans, live/dead tuples, vacuum timestamps | `pg_stat_user_tables` | PostgreSQL built-in |
| Index usage (`idx_scan`), tuples read vs. fetched, unused indexes | `pg_stat_user_indexes` | PostgreSQL built-in |
| Top slowest / highest-total-time SQL queries | `pg_stat_statements` (extension enabled in `shared_preload_libraries`) | PostgreSQL contrib extension |
| Table, TOAST, and index disk sizes | `pg_total_relation_size()`, `pg_indexes_size()`, `pg_database_size()` | PostgreSQL built-in |
| Graphical query plans, server dashboard, schema/index inspection | **pgAdmin** | External admin container (`libra-pgadmin`) |
| Container CPU %, RAM usage, block I/O, network I/O | `docker stats` | External Docker CLI / host monitor |

---

## 18. Performance Benchmarking and Evaluation

### 18.1 Benchmark Tools
- **SQL-Level:** `EXPLAIN (ANALYZE, BUFFERS)` and `pg_stat_statements`.
- **HTTP / Concurrent Load:** **Apache JMeter** or **k6** executed from **Computer 3** over the LAN.
- **Resource Telemetry:** `docker stats` + PostgreSQL `pg_stat_*` snapshots before/after each run.

### 18.2 Benchmark Scenarios (T1–T10)
| Test ID | Scenario | Measured Aspect |
| :--- | :--- | :--- |
| **T1** | Exact identifier search (`BibNum`) | Point lookup latency & index vs. sequential scan |
| **T2** | Title search | Full-text / substring search latency |
| **T3** | Author search | Text/trigram scan selectivity with NULLs |
| **T4** | ISBN search | Exact/substring match on potentially multivalued `ISBN` |
| **T5** | Subject search | Text/token matching across `Subjects` |
| **T6** | Multiple simultaneous filters | Combined `ItemType` + `ItemCollection` + `ItemLocation` + `PublicationYear` + `ReportDate` + `FloatingItem` |
| **T7** | Sorting | `ORDER BY Title / Author / PublicationYear / ItemCount` |
| **T8** | Pagination | Page 1 vs. deeper page (`OFFSET` behavior) |
| **T9** | Concurrent searches | Multi-user throughput at **1, 5, 10, and 20** concurrent users (adjusted to host hardware capacity) |
| **T10** | CSV import duration | End-to-end ~5 GB staging `COPY`, validation, and commit duration + peak backend/DB RAM |

### 18.3 Metrics & Fair Testing Protocol
Every phase (Baseline -> Config Tuning -> Maintenance -> Pooling -> Indexing -> App Code if needed) must capture:
1. Average, Median (p50), and 95th Percentile (p95) response times.
2. Throughput (Queries Per Second - QPS).
3. Container CPU %, RAM utilization, Disk I/O, and Cache Hit Ratio.
4. PostgreSQL execution time (`Execution Time` from `EXPLAIN ANALYZE`).
5. CSV import wall-clock time (T10).

**Fair Testing Rules:**
- Identical dataset snapshot, identical logical SQL result sets, identical host hardware, identical Docker CPU/RAM limits (except when Phase 4 explicitly tests Docker resource adjustments), and documented `postgresql.conf` diffs.
- **Cold-Cache vs. Warm-Cache Separation:** Cold-cache runs require restarting the PostgreSQL container and clearing OS page cache (where host OS permits) prior to measurement; warm-cache runs execute after an explicit warm-up pass. Never compare a cold baseline directly against a warm optimized run.
- **Repeatable Procedure:** Execute each query set across multiple iterations (e.g., 3+ runs per scenario), discard or separately label warm-up runs, export JMeter/k6 CSV summaries, and store raw `EXPLAIN (ANALYZE, BUFFERS)` outputs in versioned experiment logs.

### 18.4 Provisional Acceptance Targets
*Note: Exact percentage/millisecond targets are **provisional** until Computer 1 hardware specs and Phase 1 baseline numbers are recorded. No benchmark figures are fabricated here.*
- **Logical Equivalence:** Every optimized query returns the exact same logical record set as baseline.
- **Measurable Latency Reduction:** Statistically repeatable reduction in median and p95 latency for T1–T8 and higher sustained QPS in T9 after Phases 2–5 compared to Phase 1 baseline.
- **Bounded Memory Import:** T10 completes without backend/PostgreSQL OOM kills.

---

## 19. User Interface and Navigation

### 19.1 Design Direction (PUP OPAC Inspired)
Modeled after `https://ils.pup.edu.ph/`, LIBRA uses clean academic typography, high-contrast neutral/academic styling, a search-centric homepage, left-sidebar or compact top filter facets, clean tabular/card result rows, and responsive layout across desktop and laptop screens.

### 19.2 Required Pages & Navigation Structure
| Page | Route (Illustrative) | Audience | Key Elements |
| :--- | :--- | :--- | :--- |
| **1. Homepage / Library Search** | `/` | Library User | Prominent search bar, field selector (`All Fields`, `Title`, `Author`, `ISBN`, `Subject`, `BibNum`), quick dataset overview / inventory disclaimer. |
| **2. Search Results** | `/search` | Library User | Persistent search bar, multi-filter sidebar (`ItemType`, `ItemCollection`, `ItemLocation`, `PublicationYear`, `ReportDate`, `FloatingItem`), sort selector, result cards with bibliographic + snapshot fields, server-side pagination controls. |
| **3. Resource Details** | `/resources/[id]` | Library User | Full bibliographic metadata, decoded `ItemType`/`ItemCollection` descriptions, `ItemLocation`, `ItemCount`, `ReportDate`, explicit note that `ItemCount` is snapshot inventory. |
| **4. Administrator Login** | `/admin/login` | Administrator | Separate login screen with username/password authentication. |
| **5. CSV Upload & Import Management** | `/admin/imports` | Administrator | Streamed file upload, file metadata & SHA-256 check, header & sample preview, validation summary, `APPEND`/`REPLACE` selector, live progress indicator. |
| **6. Administrative Import History & DB Stats** | `/admin/history` | Administrator | Batch history table, rejected-record viewer/export, basic PostgreSQL table/index/row counts. |

---

## 20. Security Requirements

1. **Administrator Authentication & Authorization:** Admin endpoints verify signed session tokens/JWTs with `bcrypt`/`argon2` hashed passwords stored in `admin_users` (never plaintext in code).
2. **SQL Injection Prevention:** 100% parameterized queries; dynamic `ORDER BY` columns and search fields mapped through strict backend enum whitelists.
3. **CSV Upload Hardening:** Enforce `.csv` content/header validation, sanitize formula-injection characters if exporting error reports, enforce max upload cap, and store staged files outside executable paths.
4. **Network & Port Exposure:** Keep PostgreSQL (`5432`) and PgBouncer (`6432`) unbound on LAN interfaces; expose only Frontend (`3000`) to LAN clients.
5. **Secrets Hygiene:** Store DB credentials, `JWT_SECRET`, and pgAdmin passwords in `.env` excluded via `.gitignore`.

---

## 21. Acceptance Criteria

| Criteria ID | Linked Req(s) | Verification / Test Method | Pass Condition |
| :--- | :--- | :--- | :--- |
| **AC-01** | FR-001 to FR-004 | Execute UI and API searches across all 6 search fields from Computer 2. | Correct matching rows returned from PostgreSQL; zero full-dataset downloads in browser DevTools Network tab. |
| **AC-02** | FR-005 to FR-008 | Apply 3+ simultaneous filters + sort + navigate to page 2 and page 10. | Backend returns only requested page size; results match SQL `WHERE`/`ORDER BY` expectations. |
| **AC-03** | FR-009 to FR-011 | Inspect Resource Details page for any item. | Displays bibliographic metadata, decoded type/collection (if available), `ReportDate`, and explicit non-live inventory notice. |
| **AC-04** | FR-012 to FR-018 | Log in as Admin, upload ~5 GB CSV, preview headers, test malformed row handling, test duplicate detection, run `APPEND` and `REPLACE` (with simulated failure). | Backend RAM stays within container limits; malformed rows logged; duplicate blocked unless overridden; failed `REPLACE` leaves prior data intact. |
| **AC-05** | NFR-005, NFR-008 | Run `docker compose down` and `docker compose up -d`. | All imported records, import history, and indexes remain intact and queryable. |
| **AC-06** | NFR-006, NFR-009 | Disconnect internet; connect Computer 2 and Computer 3 to `http://<HOST_IP>:3000` and attempt `psql` to `<HOST_IP>:5432`. | Web OPAC works across LAN clients; direct DB connection to port `5432` from LAN client is refused/blocked. |
| **AC-07** | OBJ-04, OBJ-05 | Compare Phase 1 baseline vs. Phases 2–5 under identical cold/warm test conditions via JMeter/k6 and `EXPLAIN (ANALYZE, BUFFERS)`. | Reproducible documentation proves DB-first optimization gains with zero schema changes and no initial app code rewrites. |

---

## 22. Assumptions and Constraints

### 22.1 Verified Facts vs. Pending Verification
- **Verified:** `Dataset Sample/CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx` exists and defines `ItemCollection` and `ItemType` code metadata.
- **Pending Verification (Open Questions):**
  1. **Actual ~5 GB CSV Structure:** Exact column headers, row count, delimiter/quoting anomalies, `BibNum` multiplicity, `PublicationYear` formats, `ISBN`/`Subjects` delimiters, and `FloatingItem` values.
  2. **Computer 1 Hardware Specs:** Total physical RAM, CPU model/core count, OS (Windows + Docker Desktop vs. Linux), and disk type/free capacity (NVMe vs. SSD vs. HDD).
  3. **LAN Environment:** Static IP / DHCP reservation availability and local router/firewall policies.
  4. **Instructor Physical Topology Clarification:** Confirm whether 1 Docker server host + 2 physical client computers fully satisfies the multi-computer rubric or if App and DB must run on separate physical hosts.

### 22.2 Project Constraints
- No cloud databases, hosted backends, or internet-dependent runtime APIs.
- No application source code generation in this PRD phase.
- No fabricated dataset statistics or fabricated performance numbers.

---

## 23. Risks and Mitigation Strategies

| Risk | Likelihood | Impact | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **Dirty/malformed CSV values break `COPY`** | High | High | Stage all CSV columns as `TEXT` in `inventory_staging` first; validate and log invalid rows to `import_rejected_records` before inserting into `library_inventory`. |
| **Host disk exhaustion during 5 GB upload + indexing** | Medium | High | Measure raw CSV + index + WAL multiplier early; enforce free-space preflight check before upload and purge processed staging files if needed. |
| **Container OOM during concurrent queries or indexing** | Medium | High | Cap Docker memory limits, compute `work_mem` conservatively from `max_connections`, and test `CREATE INDEX` under realistic `maintenance_work_mem`. |
| **Unfair warm-cache bias invalidates benchmarks** | Medium | Medium | Enforce documented cold-cache vs. warm-cache reset protocol and capture `EXPLAIN (ANALYZE, BUFFERS)` cache hit/read counts. |
| **Windows Docker Desktop WSL2 I/O slowdown** | Medium | Medium | Store `pgdata` and `csv_staging` on native WSL2 ext4 / Docker named volumes rather than slow Windows `/mnt/c` bind mounts if running on Windows. |
| **Instructor requires separate physical App & DB hosts** | Low–Medium | Medium | Keep connection strings parameterized (`DATABASE_URL`) and Compose modular so `postgres` can be relocated to a second physical host cleanly if requested. |

---

## 24. Out-of-Scope Features

The following features are **explicitly excluded** to keep LIBRA focused on search and PostgreSQL optimization:
- Book reservations, holds, or wishlists.
- Borrowing, returning, renewals, fines, or full circulation workflows.
- Library patron/member registration and profile management.
- Online payments or billing.
- AI book recommendation engines or chatbots.
- Built-in e-book readers or digital asset streaming.
- External library/subscription API integrations (e.g., Z39.50, OCLC).
- Social features (reviews, ratings, comments, sharing).

---

## 25. Development Phases and Milestones

| Phase | Milestone | Key Activities & Dependencies | Exit Criteria |
| :--- | :--- | :--- | :--- |
| **Phase 1: Requirements & Dataset Inspection** | Dataset & Hardware Verified | Inspect actual ~5 GB CSV (headers, counts, types, nulls, delimiters, `BibNum` uniqueness); load code sheets from `CollectionInventory_Codes_EXCLUDED_INCLUDED.xlsx`; document Computer 1 hardware specs. | Signed-off inspection report & finalized SQL DDL types. |
| **Phase 2: Docker Infrastructure** | Reproducible Stack & LAN Ready | Create pinned `docker-compose.yml`, internal network, persistent volumes (`pgdata`, `csv_staging`, `backups`), health checks, and LAN firewall rules; verify Computer 2/3 access. | `docker compose up -d` healthy; LAN connectivity verified; port `5432` blocked on LAN. |
| **Phase 3: Database & Import Implementation** | ~5 GB Data Loaded Safely | Deploy provisional schema; build streaming FastAPI upload + `COPY FROM STDIN` staging + validation + `APPEND`/`REPLACE` logic; verify row & error counts. | Full ~5 GB dataset imported cleanly; failed replacement rollback tested. |
| **Phase 4: Core Application Development** | OPAC Search UI Complete | Build PUP-inspired Next.js homepage, field search, combined filters, sorting, server-side pagination, and resource detail page. | End-to-end search, filter, sort, pagination verified over LAN. |
| **Phase 5: Administration** | Admin Portal Operational | Implement admin login, CSV upload/preview UI, progress monitoring, import history, rejected-row viewer, and basic DB stats; enable pgAdmin. | Authenticated admin manages imports; public users blocked from `/admin`. |
| **Phase 6: Baseline Performance Testing** | Baseline Benchmarks Recorded | Run T1–T10 (1, 5, 10, 20 users) with minimal indexes & default PostgreSQL config; capture cold/warm metrics, `EXPLAIN (ANALYZE, BUFFERS)`, and `docker stats`. | Complete Phase 1 baseline benchmark dossier archived. |
| **Phase 7: Database Optimization** | DB-First Gains Proven | Execute Phases 2–5 sequentially: PostgreSQL config tuning -> `VACUUM ANALYZE` -> Docker tuning & PgBouncer evaluation -> targeted B-tree/GIN/`pg_trgm` indexes. | Measurable, repeatable improvement documented without initial app code changes. |
| **Phase 8: Multi-Computer Testing** | LAN Concurrency Validated | Run concurrent search & load tests from Computer 2 and Computer 3 across LAN; verify stability and network behavior. | Multi-computer test logs & resource telemetry recorded. |
| **Phase 9: Evaluation & Documentation** | Final Academic Submission | Compile baseline vs. optimized comparison tables, configuration diffs, rollback steps, and final technical presentation. | Complete reproducible report ready for DBMS defense. |
