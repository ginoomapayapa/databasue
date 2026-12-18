"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { SEARCH_FIELD_OPTIONS, type SearchField } from "@/lib/types";

interface SearchBarProps {
  initialQuery?: string;
  initialField?: SearchField;
  onSearchSubmit?: (q: string, field: SearchField) => void;
  size?: "hero" | "compact";
}

export function SearchBar({
  initialQuery = "",
  initialField = "all",
  onSearchSubmit,
  size = "hero",
}: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [field, setField] = useState<SearchField>(initialField);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (onSearchSubmit) {
      onSearchSubmit(query, field);
      return;
    }
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    params.set("field", field);
    params.set("page", "1");
    router.push(`/search?${params.toString()}`);
  }

  const isHero = size === "hero";

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      aria-label="Library Catalog Search"
      className="w-full"
    >
      <div
        className={`flex flex-col gap-2 rounded-lg border border-[#d4d0c5] bg-white p-2 shadow-sm sm:flex-row sm:items-stretch ${
          isHero ? "p-2.5 shadow-md" : "p-1.5"
        }`}
      >
        <div className="sm:w-52 shrink-0">
          <label htmlFor="search-field-select" className="sr-only">
            Search Field
          </label>
          <select
            id="search-field-select"
            value={field}
            onChange={(e) => setField(e.target.value as SearchField)}
            className={`w-full rounded-md border border-[#e2e0d8] bg-[#f8f7f4] px-3 font-medium text-[#1e293b] focus:border-[#7b1113] focus:outline-none ${
              isHero ? "h-12 text-sm" : "h-10 text-sm"
            }`}
          >
            {SEARCH_FIELD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1">
          <label htmlFor="search-query-input" className="sr-only">
            Search library resources
          </label>
          <input
            id="search-query-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, author, ISBN, subject, or BibNum..."
            className={`w-full rounded-md border border-transparent px-3 text-[#1e293b] placeholder:text-[#7c8594] focus:border-[#7b1113] focus:outline-none ${
              isHero ? "h-12 text-base" : "h-10 text-sm"
            }`}
          />
        </div>

        <button
          type="submit"
          className={`inline-flex items-center justify-center gap-2 rounded-md bg-[#7b1113] px-6 font-semibold text-white hover:bg-[#5c0c0e] focus:outline-none focus:ring-2 focus:ring-[#c69214] transition-colors cursor-pointer ${
            isHero ? "h-12 text-sm" : "h-10 text-sm"
          }`}
        >
          <Search className="h-4 w-4" />
          <span>Search Catalog</span>
        </button>
      </div>
    </form>
  );
}
