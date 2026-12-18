-- LIBRA Phase 5: Database-Level Indexing (Physical Optimization Only)
-- DO NOT run automatically during Phase 1 Baseline!
-- Apply ONLY after documenting Phase 1-4 benchmarks and inspecting EXPLAIN (ANALYZE, BUFFERS).

-- 1. B-tree indexes for exact identifier lookups, sorting, and date/year filtering
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_library_inventory_bib_num
    ON library_inventory (bib_num);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_library_inventory_report_date
    ON library_inventory (report_date);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_library_inventory_pub_year_num
    ON library_inventory (publication_year_num)
    WHERE publication_year_num IS NOT NULL;

-- 2. Composite B-tree indexes for frequently combined filter dimensions
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_library_inventory_loc_type
    ON library_inventory (item_location, item_type);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_library_inventory_collection_date
    ON library_inventory (item_collection, report_date);

-- 3. GIN full-text expression indexes (zero logical schema change)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_library_inventory_fts_title
    ON library_inventory USING GIN (to_tsvector('simple', coalesce(title, '')));

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_library_inventory_fts_subjects
    ON library_inventory USING GIN (to_tsvector('simple', coalesce(subjects_raw, '')));

-- 4. pg_trgm GIN indexes for substring (ILIKE '%...%') matching (evaluate disk/import impact)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_library_inventory_trgm_title
    ON library_inventory USING GIN (title gin_trgm_ops);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_library_inventory_trgm_author
    ON library_inventory USING GIN (author gin_trgm_ops);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_library_inventory_trgm_isbn
    ON library_inventory USING GIN (isbn_raw gin_trgm_ops);

ANALYZE library_inventory;
