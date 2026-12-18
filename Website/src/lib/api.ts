import type {
  DbStats,
  FilterOptionsResponse,
  ImportBatch,
  ImportMode,
  InventoryRecord,
  RejectedRecord,
  SearchParamsState,
  SearchResponse,
  UploadInitResponse,
  UploadInspection,
} from "./types";

const ADMIN_TOKEN_KEY = "libra_admin_token";

export class ApiError extends Error {
  status: number;
  isNetworkError: boolean;

  constructor(message: string, status = 0, isNetworkError = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ADMIN_TOKEN_KEY);
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  requireAuth = false
): Promise<T> {
  const headers = new Headers(options.headers);
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (requireAuth) {
    const token = getAdminToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      "Unable to reach the LIBRA FastAPI backend. Ensure the backend service is running.",
      0,
      true
    );
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const data = await response.json();
      if (typeof data?.detail === "string") {
        detail = data.detail;
      } else if (typeof data?.message === "string") {
        detail = data.message;
      }
    } catch {
      // Ignore JSON parse failures on non-JSON error pages (e.g., 502 Bad Gateway)
      if (response.status >= 502 && response.status <= 504) {
        throw new ApiError(
          "Backend API gateway unreachable (FastAPI service may be offline).",
          response.status,
          true
        );
      }
    }
    throw new ApiError(detail, response.status, false);
  }

  return (await response.json()) as T;
}

export function buildSearchQueryString(state: SearchParamsState): string {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("q", state.q.trim());
  params.set("field", state.field);
  if (state.filters.itemType) params.set("item_type", state.filters.itemType);
  if (state.filters.itemCollection)
    params.set("item_collection", state.filters.itemCollection);
  if (state.filters.itemLocation)
    params.set("item_location", state.filters.itemLocation);
  if (state.filters.publicationYear)
    params.set("publication_year", state.filters.publicationYear);
  if (state.filters.reportDate)
    params.set("report_date", state.filters.reportDate);
  if (state.filters.floatingItem)
    params.set("floating_item", state.filters.floatingItem);
  params.set("sort_by", state.sortBy);
  params.set("sort_order", state.sortOrder);
  params.set("page", String(state.page));
  params.set("page_size", String(state.pageSize));
  return params.toString();
}

export async function searchInventory(
  state: SearchParamsState,
  signal?: AbortSignal
): Promise<SearchResponse> {
  const qs = buildSearchQueryString(state);
  return requestJson<SearchResponse>(`/api/v1/search?${qs}`, { signal });
}

export async function fetchFilterOptions(
  signal?: AbortSignal
): Promise<FilterOptionsResponse> {
  return requestJson<FilterOptionsResponse>("/api/v1/filters", { signal });
}

export async function fetchResourceById(
  id: string,
  signal?: AbortSignal
): Promise<InventoryRecord> {
  return requestJson<InventoryRecord>(
    `/api/v1/resources/${encodeURIComponent(id)}`,
    { signal }
  );
}

export async function adminLogin(
  username: string,
  password: string
): Promise<{ access_token: string; token_type: string }> {
  const data = await requestJson<{ access_token: string; token_type: string }>(
    "/api/v1/admin/login",
    {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }
  );
  if (data.access_token) {
    setAdminToken(data.access_token);
  }
  return data;
}

export async function verifyAdminSession(): Promise<{ username: string }> {
  return requestJson<{ username: string }>("/api/v1/admin/me", {}, true);
}

/**
 * Streams a large (~5 GB) CSV file to the backend staging volume in fixed chunks
 * so neither the browser nor the Next.js proxy buffers the entire file in memory.
 */
export async function uploadCsvInChunks(
  file: File,
  onProgress: (bytesUploaded: number, totalBytes: number) => void,
  signal?: AbortSignal
): Promise<UploadInspection> {
  const init = await requestJson<UploadInitResponse>(
    "/api/v1/admin/imports/upload/init",
    {
      method: "POST",
      body: JSON.stringify({
        filename: file.name,
        file_size_bytes: file.size,
      }),
      signal,
    },
    true
  );

  const chunkSize = init.chunk_size_bytes || 4 * 1024 * 1024;
  let offset = 0;
  let chunkIndex = 0;

  while (offset < file.size) {
    if (signal?.aborted) {
      throw new DOMException("Upload cancelled", "AbortError");
    }

    const end = Math.min(offset + chunkSize, file.size);
    const slice = file.slice(offset, end);
    const formData = new FormData();
    formData.append("chunk", slice, file.name);
    formData.append("chunk_index", String(chunkIndex));
    formData.append("offset", String(offset));

    await requestJson<{ received_bytes: number }>(
      `/api/v1/admin/imports/upload/${encodeURIComponent(init.upload_id)}/chunk`,
      {
        method: "POST",
        body: formData,
        signal,
      },
      true
    );

    offset = end;
    chunkIndex += 1;
    onProgress(offset, file.size);
  }

  return requestJson<UploadInspection>(
    `/api/v1/admin/imports/upload/${encodeURIComponent(init.upload_id)}/complete`,
    {
      method: "POST",
      signal,
    },
    true
  );
}

export async function startImportBatch(payload: {
  upload_id: string;
  import_mode: ImportMode;
  allow_duplicate: boolean;
}): Promise<ImportBatch> {
  return requestJson<ImportBatch>(
    "/api/v1/admin/imports/start",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export async function fetchImportBatchStatus(
  batchId: number
): Promise<ImportBatch> {
  return requestJson<ImportBatch>(
    `/api/v1/admin/imports/${batchId}`,
    {},
    true
  );
}

export async function fetchImportHistory(): Promise<{ batches: ImportBatch[] }> {
  return requestJson<{ batches: ImportBatch[] }>(
    "/api/v1/admin/imports",
    {},
    true
  );
}

export async function fetchRejectedRecords(
  batchId: number,
  page = 1,
  pageSize = 50
): Promise<{ items: RejectedRecord[]; total: number }> {
  return requestJson<{ items: RejectedRecord[]; total: number }>(
    `/api/v1/admin/imports/${batchId}/rejected?page=${page}&page_size=${pageSize}`,
    {},
    true
  );
}

export async function fetchDbStats(): Promise<DbStats> {
  return requestJson<DbStats>("/api/v1/admin/stats", {}, true);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}
