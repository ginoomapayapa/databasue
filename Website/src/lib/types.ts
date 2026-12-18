export type SearchField =
  | "all"
  | "title"
  | "author"
  | "isbn"
  | "subject"
  | "bibnum";

export type SortField =
  | "title"
  | "author"
  | "publication_year"
  | "item_count";

export type SortOrder = "asc" | "desc";

export interface SearchFilters {
  itemType: string;
  itemCollection: string;
  itemLocation: string;
  publicationYear: string;
  reportDate: string;
  floatingItem: string;
}

export interface SearchParamsState {
  q: string;
  field: SearchField;
  filters: SearchFilters;
  sortBy: SortField;
  sortOrder: SortOrder;
  page: number;
  pageSize: number;
}

export interface InventoryRecord {
  id: number;
  bib_num: string | number | null;
  title: string | null;
  author: string | null;
  isbn: string | null;
  publication_year: string | null;
  publication_year_num?: number | null;
  publisher: string | null;
  subjects: string | null;
  item_type: string | null;
  item_type_description?: string | null;
  item_collection: string | null;
  item_collection_description?: string | null;
  floating_item: string | null;
  item_location: string | null;
  report_date: string | null;
  item_count: number | null;
  batch_id?: number | null;
}

export interface SearchResponse {
  items: InventoryRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  execution_time_ms?: number;
}

export interface FilterOption {
  value: string;
  label?: string;
}

export interface FilterOptionsResponse {
  item_types: FilterOption[];
  item_collections: FilterOption[];
  item_locations: FilterOption[];
  publication_years: FilterOption[];
  report_dates: FilterOption[];
  floating_items: FilterOption[];
}

export type ImportMode = "APPEND" | "REPLACE";

export type ImportStatus =
  | "UPLOADED"
  | "VALIDATING"
  | "STAGING"
  | "COMMITTING"
  | "COMPLETED"
  | "FAILED";

export interface UploadInitResponse {
  upload_id: string;
  chunk_size_bytes: number;
}

export interface UploadInspection {
  upload_id: string;
  filename: string;
  file_size_bytes: number;
  file_sha256: string;
  is_duplicate: boolean;
  duplicate_batch_id?: number | null;
  delimiter: string;
  encoding: string;
  detected_headers: string[];
  missing_required_headers: string[];
  sample_rows: Record<string, string>[];
}

export interface ImportBatch {
  id: number;
  filename: string;
  file_size_bytes: number;
  file_sha256: string;
  import_mode: ImportMode;
  status: ImportStatus;
  total_rows: number | null;
  inserted_rows: number | null;
  rejected_rows: number | null;
  started_at: string;
  completed_at: string | null;
  error_summary: string | null;
  progress_percent?: number | null;
}

export interface RejectedRecord {
  id: number;
  batch_id: number;
  line_number: number;
  rejection_reason: string;
  raw_payload: string;
  created_at: string;
}

export interface DbStats {
  total_records: number;
  database_size_pretty: string;
  table_size_pretty: string;
  indexes_size_pretty: string;
  last_import_at: string | null;
  last_import_status: ImportStatus | null;
}

export const SEARCH_FIELD_OPTIONS: { value: SearchField; label: string }[] = [
  { value: "all", label: "All Fields / Keyword" },
  { value: "title", label: "Title" },
  { value: "author", label: "Author" },
  { value: "isbn", label: "ISBN" },
  { value: "subject", label: "Subject" },
  { value: "bibnum", label: "BibNum" },
];

export const SORT_FIELD_OPTIONS: { value: SortField; label: string }[] = [
  { value: "title", label: "Title" },
  { value: "author", label: "Author" },
  { value: "publication_year", label: "Publication Year" },
  { value: "item_count", label: "Item Count (Snapshot)" },
];

export const EXPECTED_CSV_HEADERS = [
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
];
