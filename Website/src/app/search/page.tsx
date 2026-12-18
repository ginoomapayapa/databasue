"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SearchBar } from "@/components/SearchBar";
import {
  BackendStatusBanner,
  SnapshotBanner,
} from "@/components/SnapshotBanner";
import {
  ApiError,
  buildSearchQueryString,
  fetchFilterOptions,
  searchInventory,
} from "@/lib/api";
import {
  SORT_FIELD_OPTIONS,
  type FilterOptionsResponse,
  type SearchField,
  type SearchFilters,
  type SearchParamsState,
  type SearchResponse,
  type SortField,
  type SortOrder,
} from "@/lib/types";

const EMPTY_FILTERS: SearchFilters = {
  itemType: "",
  itemCollection: "",
  itemLocation: "",
  publicationYear: "",
  reportDate: "",
  floatingItem: "",
};

function parseStateFromParams(
  params: ReturnType<typeof useSearchParams>
): SearchParamsState {
  const fieldRaw = params.get("field") || "all";
  const validFields: SearchField[] = [
    "all",
    "title",
    "author",
    "isbn",
    "subject",
    "bibnum",
  ];
  const field = validFields.includes(fieldRaw as SearchField)
    ? (fieldRaw as SearchField)
    : "all";

  const sortRaw = params.get("sort_by") || "title";
  const validSorts: SortField[] = [
    "title",
    "author",
    "publication_year",
    "item_count",
  ];
  const sortBy = validSorts.includes(sortRaw as SortField)
    ? (sortRaw as SortField)
    : "title";

  const orderRaw = params.get("sort_order") === "desc" ? "desc" : "asc";
  const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
  const pageSizeRaw = Number.parseInt(params.get("page_size") || "20", 10) || 20;
  const pageSize = [20, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 20;

  return {
    q: params.get("q") || "",
    field,
    filters: {
      itemType: params.get("item_type") || "",
      itemCollection: params.get("item_collection") || "",
      itemLocation: params.get("item_location") || "",
      publicationYear: params.get("publication_year") || "",
      reportDate: params.get("report_date") || "",
      floatingItem: params.get("floating_item") || "",
    },
    sortBy,
    sortOrder: orderRaw,
    page,
    pageSize,
  };
}

function SearchResultsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const state = useMemo(
    () => parseStateFromParams(searchParams),
    [searchParams]
  );

  const [results, setResults] = useState<SearchResponse | null>(null);
  const [filterOptions, setFilterOptions] =
    useState<FilterOptionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBackendOffline, setIsBackendOffline] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);

  const navigateWithState = useCallback(
    (next: SearchParamsState) => {
      const qs = buildSearchQueryString(next);
      router.push(`/search?${qs}`);
    },
    [router]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchFilterOptions(controller.signal)
      .then((data) => setFilterOptions(data))
      .catch(() => {
        // Filter options error is surfaced if search also fails
      });
    return () => controller.abort();
  }, [retryCounter]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setErrorMsg(null);
    setIsBackendOffline(false);

    searchInventory(state, controller.signal)
      .then((data) => {
        setResults(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (err instanceof ApiError) {
          setIsBackendOffline(err.isNetworkError);
          setErrorMsg(err.message);
        } else {
          setErrorMsg("Unexpected error while querying catalog.");
        }
        setResults(null);
        setLoading(false);
      });

    return () => controller.abort();
  }, [state, retryCounter]);

  function updateFilter<K extends keyof SearchFilters>(
    key: K,
    value: SearchFilters[K]
  ) {
    navigateWithState({
      ...state,
      filters: { ...state.filters, [key]: value },
      page: 1,
    });
  }

  function clearFilters() {
    navigateWithState({
      ...state,
      filters: EMPTY_FILTERS,
      page: 1,
    });
  }

  const activeFilterCount = Object.values(state.filters).filter(Boolean).length;

  const filterSidebar = (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-[#e2e0d8] pb-3">
        <h2 className="flex items-center gap-2 font-serif-academic text-base font-bold text-[#1e293b]">
          <Filter className="h-4 w-4 text-[#7b1113]" />
          <span>Refine Results</span>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-[#7b1113] px-2 py-0.5 text-xs text-white">
              {activeFilterCount}
            </span>
          )}
        </h2>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#7b1113] hover:underline cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>

      <FilterField
        id="filter-item-type"
        label="Item Type"
        value={state.filters.itemType}
        options={filterOptions?.item_types}
        placeholder="All Item Types"
        onChange={(v) => updateFilter("itemType", v)}
      />

      <FilterField
        id="filter-item-collection"
        label="Item Collection"
        value={state.filters.itemCollection}
        options={filterOptions?.item_collections}
        placeholder="All Collections"
        onChange={(v) => updateFilter("itemCollection", v)}
      />

      <FilterField
        id="filter-item-location"
        label="Item Location"
        value={state.filters.itemLocation}
        options={filterOptions?.item_locations}
        placeholder="All Locations"
        onChange={(v) => updateFilter("itemLocation", v)}
      />

      <div>
        <label
          htmlFor="filter-pub-year"
          className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#5b6472]"
        >
          Publication Year
        </label>
        {filterOptions?.publication_years?.length ? (
          <select
            id="filter-pub-year"
            value={state.filters.publicationYear}
            onChange={(e) => updateFilter("publicationYear", e.target.value)}
            className="w-full rounded-md border border-[#d4d0c5] bg-white px-2.5 py-2 text-sm text-[#1e293b] focus:border-[#7b1113] focus:outline-none"
          >
            <option value="">All Years</option>
            {filterOptions.publication_years.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label || opt.value}
              </option>
            ))}
          </select>
        ) : (
          <input
            id="filter-pub-year"
            type="text"
            value={state.filters.publicationYear}
            onChange={(e) => updateFilter("publicationYear", e.target.value)}
            placeholder="e.g. 2018"
            className="w-full rounded-md border border-[#d4d0c5] bg-white px-2.5 py-2 text-sm text-[#1e293b] focus:border-[#7b1113] focus:outline-none"
          />
        )}
      </div>

      <FilterField
        id="filter-report-date"
        label="Report Date (Snapshot)"
        value={state.filters.reportDate}
        options={filterOptions?.report_dates}
        placeholder="All Report Dates"
        onChange={(v) => updateFilter("reportDate", v)}
      />

      <FilterField
        id="filter-floating-item"
        label="Floating Item"
        value={state.filters.floatingItem}
        options={filterOptions?.floating_items}
        placeholder="All Items"
        onChange={(v) => updateFilter("floatingItem", v)}
      />
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar compact />

      <div className="border-b border-[#e2e0d8] bg-[#f1efe9] px-4 py-4 sm:px-6">
        <div className="mx-auto max-w-7xl">
          <SearchBar
            key={`${state.q}-${state.field}`}
            initialQuery={state.q}
            initialField={state.field}
            size="compact"
            onSearchSubmit={(q, field) =>
              navigateWithState({
                ...state,
                q,
                field,
                page: 1,
              })
            }
          />
        </div>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <div className="mb-5">
          <SnapshotBanner />
        </div>

        <div className="flex flex-col gap-6 lg:flex-row">
          {/* Desktop Sidebar */}
          <aside className="hidden w-72 shrink-0 lg:block">
            <div className="sticky top-6 rounded-lg border border-[#e2e0d8] bg-white p-4 shadow-xs">
              {filterSidebar}
            </div>
          </aside>

          {/* Mobile Filter Drawer */}
          {mobileFiltersOpen && (
            <div className="fixed inset-0 z-50 flex bg-black/50 lg:hidden">
              <div className="h-full w-80 max-w-full overflow-y-auto bg-white p-5 shadow-xl">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-serif-academic text-lg font-bold">
                    Filters
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(false)}
                    className="rounded p-1 hover:bg-slate-100"
                    aria-label="Close filters"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {filterSidebar}
              </div>
            </div>
          )}

          {/* Results Column */}
          <section className="min-w-0 flex-1 space-y-4">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e2e0d8] bg-white px-4 py-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#d4d0c5] px-3 py-1.5 text-xs font-semibold text-[#1e293b] hover:bg-[#f8f7f4] lg:hidden"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ""}
                </button>
                <div className="text-sm text-[#5b6472]">
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-[#7b1113]" />
                      Querying PostgreSQL...
                    </span>
                  ) : results ? (
                    <span>
                      Showing{" "}
                      <strong className="text-[#1e293b]">
                        {results.items.length === 0
                          ? 0
                          : (results.page - 1) * results.page_size + 1}
                        –
                        {(results.page - 1) * results.page_size +
                          results.items.length}
                      </strong>{" "}
                      of{" "}
                      <strong className="text-[#1e293b]">
                        {results.total.toLocaleString()}
                      </strong>{" "}
                      records
                      {typeof results.execution_time_ms === "number" && (
                        <span className="ml-2 text-xs text-[#7c8594]">
                          ({results.execution_time_ms.toFixed(1)} ms)
                        </span>
                      )}
                    </span>
                  ) : (
                    <span>Catalog Search</span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                <label
                  htmlFor="sort-by-select"
                  className="inline-flex items-center gap-1 font-medium text-[#5b6472]"
                >
                  <ArrowDownUp className="h-3.5 w-3.5" />
                  Sort:
                </label>
                <select
                  id="sort-by-select"
                  value={state.sortBy}
                  onChange={(e) =>
                    navigateWithState({
                      ...state,
                      sortBy: e.target.value as SortField,
                      page: 1,
                    })
                  }
                  className="rounded border border-[#d4d0c5] bg-[#f8f7f4] px-2.5 py-1.5 text-xs sm:text-sm focus:border-[#7b1113] focus:outline-none"
                >
                  {SORT_FIELD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Sort direction"
                  value={state.sortOrder}
                  onChange={(e) =>
                    navigateWithState({
                      ...state,
                      sortOrder: e.target.value as SortOrder,
                      page: 1,
                    })
                  }
                  className="rounded border border-[#d4d0c5] bg-[#f8f7f4] px-2.5 py-1.5 text-xs sm:text-sm focus:border-[#7b1113] focus:outline-none"
                >
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>

                <select
                  aria-label="Results per page"
                  value={state.pageSize}
                  onChange={(e) =>
                    navigateWithState({
                      ...state,
                      pageSize: Number.parseInt(e.target.value, 10),
                      page: 1,
                    })
                  }
                  className="rounded border border-[#d4d0c5] bg-[#f8f7f4] px-2.5 py-1.5 text-xs sm:text-sm focus:border-[#7b1113] focus:outline-none"
                >
                  <option value={20}>20 / page</option>
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                </select>
              </div>
            </div>

            {/* Error / Backend Offline */}
            {errorMsg && isBackendOffline && (
              <BackendStatusBanner
                message={errorMsg}
                onRetry={() => setRetryCounter((c) => c + 1)}
              />
            )}

            {errorMsg && !isBackendOffline && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                {errorMsg}
              </div>
            )}

            {/* Empty state */}
            {!loading && !errorMsg && results && results.items.length === 0 && (
              <div className="rounded-lg border border-[#e2e0d8] bg-white p-10 text-center">
                <p className="font-serif-academic text-lg font-bold text-[#1e293b]">
                  No matching library records found
                </p>
                <p className="mt-1 text-sm text-[#5b6472]">
                  Try broadening your search terms, changing the search field,
                  or clearing active inventory filters.
                </p>
              </div>
            )}

            {/* Result Cards */}
            {!loading && results && results.items.length > 0 && (
              <div className="space-y-3">
                {results.items.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-lg border border-[#e2e0d8] bg-white p-4 shadow-xs hover:border-[#7b1113]/50 transition-colors sm:p-5"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5b6472]">
                          {item.bib_num !== null && (
                            <span className="rounded bg-[#f1efe9] px-2 py-0.5 font-mono font-semibold text-[#1e293b]">
                              BibNum: {String(item.bib_num)}
                            </span>
                          )}
                          {item.item_type && (
                            <span className="rounded bg-[#7b1113]/10 px-2 py-0.5 font-medium text-[#7b1113]">
                              {item.item_type}
                            </span>
                          )}
                          {item.item_collection && (
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                              {item.item_collection}
                            </span>
                          )}
                          {item.floating_item && (
                            <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800 border border-amber-200">
                              Floating: {item.floating_item}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2 font-serif-academic text-lg font-bold text-[#7b1113]">
                          <Link
                            href={`/resources/${item.id}`}
                            className="hover:underline"
                          >
                            {item.title || "(Untitled Resource)"}
                          </Link>
                        </h3>

                        <p className="mt-1 text-sm text-[#1e293b]">
                          <span className="font-medium text-[#5b6472]">
                            Author:{" "}
                          </span>
                          {item.author || "Not specified"}
                        </p>

                        <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-xs text-[#5b6472] sm:grid-cols-2 lg:grid-cols-3">
                          <div>
                            <dt className="inline font-semibold text-[#1e293b]">
                              Publisher:{" "}
                            </dt>
                            <dd className="inline">
                              {item.publisher || "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="inline font-semibold text-[#1e293b]">
                              Publication Year:{" "}
                            </dt>
                            <dd className="inline">
                              {item.publication_year || "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="inline font-semibold text-[#1e293b]">
                              ISBN:{" "}
                            </dt>
                            <dd className="inline font-mono">
                              {item.isbn || "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="inline font-semibold text-[#1e293b]">
                              Location:{" "}
                            </dt>
                            <dd className="inline">
                              {item.item_location || "—"}
                            </dd>
                          </div>
                          <div className="sm:col-span-2">
                            <dt className="inline font-semibold text-[#1e293b]">
                              Subjects:{" "}
                            </dt>
                            <dd className="inline">
                              {item.subjects || "—"}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="shrink-0 rounded-md border border-[#e5d29c] bg-[#fdf6e3] p-3 text-left sm:w-44 sm:text-right">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7a5812]">
                          Snapshot Inventory
                        </p>
                        <p className="mt-0.5 text-xl font-bold text-[#1e293b]">
                          {item.item_count ?? "—"}
                          <span className="ml-1 text-xs font-normal text-[#5b6472]">
                            recorded
                          </span>
                        </p>
                        <p className="mt-1 text-[11px] text-[#5b6472]">
                          ReportDate: {item.report_date || "—"}
                        </p>
                        <Link
                          href={`/resources/${item.id}`}
                          className="mt-2 inline-block text-xs font-semibold text-[#7b1113] hover:underline"
                        >
                          View Details &rarr;
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Server-Side Pagination Controls */}
            {results && results.total_pages > 1 && (
              <nav
                aria-label="Search Results Pagination"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e2e0d8] bg-white px-4 py-3 text-sm"
              >
                <span className="text-xs text-[#5b6472]">
                  Page <strong>{results.page}</strong> of{" "}
                  <strong>{results.total_pages.toLocaleString()}</strong>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={results.page <= 1}
                    onClick={() =>
                      navigateWithState({ ...state, page: results.page - 1 })
                    }
                    className="inline-flex items-center gap-1 rounded border border-[#d4d0c5] px-3 py-1.5 text-xs font-semibold text-[#1e293b] hover:bg-[#f8f7f4] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </button>

                  {getPageWindow(results.page, results.total_pages).map(
                    (p, idx) =>
                      p === "..." ? (
                        <span key={`ellipsis-${idx}`} className="px-2 text-xs">
                          ...
                        </span>
                      ) : (
                        <button
                          key={p}
                          type="button"
                          onClick={() =>
                            navigateWithState({ ...state, page: p })
                          }
                          className={`rounded border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            p === results.page
                              ? "border-[#7b1113] bg-[#7b1113] text-white"
                              : "border-[#d4d0c5] text-[#1e293b] hover:bg-[#f8f7f4]"
                          }`}
                        >
                          {p}
                        </button>
                      )
                  )}

                  <button
                    type="button"
                    disabled={results.page >= results.total_pages}
                    onClick={() =>
                      navigateWithState({ ...state, page: results.page + 1 })
                    }
                    className="inline-flex items-center gap-1 rounded border border-[#d4d0c5] px-3 py-1.5 text-xs font-semibold text-[#1e293b] hover:bg-[#f8f7f4] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </nav>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

function FilterField({
  id,
  label,
  value,
  options,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options?: { value: string; label?: string }[];
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#5b6472]"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-[#d4d0c5] bg-white px-2.5 py-2 text-sm text-[#1e293b] focus:border-[#7b1113] focus:outline-none"
      >
        <option value="">{placeholder}</option>
        {options?.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label ? `${opt.value} — ${opt.label}` : opt.value}
          </option>
        ))}
      </select>
    </div>
  );
}

function getPageWindow(
  current: number,
  total: number
): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | "...")[] = [1];
  if (current > 3) pages.push("...");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-[#5b6472]">
          Loading catalog search...
        </div>
      }
    >
      <SearchResultsContent />
    </Suspense>
  );
}
