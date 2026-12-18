-- LIBRA Phase 1 Baseline Schema (PostgreSQL 16)
-- Note: Deliberately omits search indexes (GIN, pg_trgm, filter B-trees)
-- so Phase 1 baseline performance can be measured before Phase 5 indexing.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

CREATE TABLE IF NOT EXISTS admin_users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(64) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS item_type_codes (
    code VARCHAR(32) PRIMARY KEY,
    description TEXT,
    included_in_inventory BOOLEAN,
    format_group TEXT,
    format_subgroup TEXT,
    category_group TEXT,
    category_subgroup TEXT,
    age_group TEXT
);

CREATE TABLE IF NOT EXISTS item_collection_codes (
    code VARCHAR(32) PRIMARY KEY,
    description TEXT,
    included_in_inventory BOOLEAN,
    format_group TEXT,
    format_subgroup TEXT,
    category_group TEXT,
    category_subgroup TEXT,
    age_group TEXT
);

CREATE TABLE IF NOT EXISTS import_batches (
    id BIGSERIAL PRIMARY KEY,
    filename TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    file_sha256 CHAR(64) NOT NULL,
    import_mode VARCHAR(16) NOT NULL CHECK (import_mode IN ('APPEND', 'REPLACE')),
    status VARCHAR(24) NOT NULL CHECK (
        status IN ('UPLOADED', 'VALIDATING', 'STAGING', 'COMMITTING', 'COMPLETED', 'FAILED')
    ),
    total_rows BIGINT DEFAULT 0,
    inserted_rows BIGINT DEFAULT 0,
    rejected_rows BIGINT DEFAULT 0,
    progress_percent INTEGER DEFAULT 0,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    error_summary TEXT,
    initiated_by BIGINT REFERENCES admin_users(id)
);

-- Prevent accidental duplicate re-imports of an identical completed CSV
CREATE UNIQUE INDEX IF NOT EXISTS uq_import_batches_completed_sha256
    ON import_batches (file_sha256)
    WHERE status = 'COMPLETED';

CREATE TABLE IF NOT EXISTS import_rejected_records (
    id BIGSERIAL PRIMARY KEY,
    batch_id BIGINT NOT NULL REFERENCES import_batches(id) ON DELETE CASCADE,
    line_number BIGINT NOT NULL,
    raw_payload TEXT NOT NULL,
    rejection_reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Staging table with all-TEXT columns so COPY FROM STDIN handles dirty CSV values
CREATE UNLOGGED TABLE IF NOT EXISTS inventory_staging (
    batch_id BIGINT NOT NULL,
    raw_line_no BIGINT NOT NULL,
    bib_num TEXT,
    title TEXT,
    author TEXT,
    isbn TEXT,
    publication_year TEXT,
    publisher TEXT,
    subjects TEXT,
    item_type TEXT,
    item_collection TEXT,
    floating_item TEXT,
    item_location TEXT,
    report_date TEXT,
    item_count TEXT
);

-- Active production inventory table (Baseline: PK + FK only)
CREATE TABLE IF NOT EXISTS library_inventory (
    id BIGSERIAL PRIMARY KEY,
    batch_id BIGINT NOT NULL REFERENCES import_batches(id),
    bib_num BIGINT,
    title TEXT,
    author TEXT,
    isbn_raw TEXT,
    publication_year_raw TEXT,
    publication_year_num SMALLINT,
    publisher TEXT,
    subjects_raw TEXT,
    item_type VARCHAR(32),
    item_collection VARCHAR(32),
    floating_item TEXT,
    item_location VARCHAR(32),
    report_date DATE,
    item_count INTEGER
);
