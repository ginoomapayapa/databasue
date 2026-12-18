import Link from "next/link";
import { BookMarked, Filter, Layers, SearchCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SearchBar } from "@/components/SearchBar";
import { SnapshotBanner } from "@/components/SnapshotBanner";

const SEARCH_GUIDES = [
  {
    field: "all",
    title: "All Fields / Keyword",
    description:
      "Search across bibliographic titles, authors, subjects, and identifiers.",
  },
  {
    field: "title",
    title: "Title",
    description:
      "Locate books, media, periodicals, and documents by resource title.",
  },
  {
    field: "author",
    title: "Author",
    description:
      "Filter by personal author, editor, or corporate creator names.",
  },
  {
    field: "isbn",
    title: "ISBN",
    description:
      "Match ISBN-10 or ISBN-13 strings (including multi-ISBN records).",
  },
  {
    field: "subject",
    title: "Subject",
    description:
      "Explore topical headings and classification subjects across the collection.",
  },
  {
    field: "bibnum",
    title: "BibNum",
    description:
      "Look up all inventory rows associated with a bibliographic record number.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero Search Section inspired by PUP University Library OPAC */}
        <section className="border-b border-[#e2e0d8] bg-gradient-to-b from-[#7b1113] via-[#6b0f11] to-[#560b0d] px-4 py-12 text-white sm:px-6 sm:py-16">
          <div className="mx-auto max-w-4xl">
            <div className="mb-6 text-center">
              <p className="mb-2 inline-block rounded-full border border-[#c69214]/50 bg-black/20 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#f3e5ab]">
                Online Public Access Catalog
              </p>
              <h1 className="font-serif-academic text-3xl font-bold tracking-tight sm:text-4xl">
                Search the Library Collection Inventory
              </h1>
              <p className="mx-auto mt-2 max-w-2xl text-sm text-white/85 sm:text-base">
                Query bibliographic and inventory snapshot records stored in
                PostgreSQL with server-side filtering, sorting, and pagination.
              </p>
            </div>

            <SearchBar size="hero" />

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-white/85">
              <span>Supported search fields:</span>
              <Link
                href="/search?field=title"
                className="underline decoration-[#c69214] underline-offset-4 hover:text-[#f3e5ab]"
              >
                Title
              </Link>
              <Link
                href="/search?field=author"
                className="underline decoration-[#c69214] underline-offset-4 hover:text-[#f3e5ab]"
              >
                Author
              </Link>
              <Link
                href="/search?field=isbn"
                className="underline decoration-[#c69214] underline-offset-4 hover:text-[#f3e5ab]"
              >
                ISBN
              </Link>
              <Link
                href="/search?field=subject"
                className="underline decoration-[#c69214] underline-offset-4 hover:text-[#f3e5ab]"
              >
                Subject
              </Link>
              <Link
                href="/search?field=bibnum"
                className="underline decoration-[#c69214] underline-offset-4 hover:text-[#f3e5ab]"
              >
                BibNum
              </Link>
            </div>
          </div>
        </section>

        {/* Notice + Capabilities */}
        <section className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
          <SnapshotBanner />

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[#e2e0d8] bg-white p-5 shadow-xs">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md bg-[#7b1113]/10 text-[#7b1113]">
                <SearchCheck className="h-5 w-5" />
              </div>
              <h2 className="font-serif-academic text-base font-bold text-[#1e293b]">
                Database-Executed Search
              </h2>
              <p className="mt-1.5 text-sm text-[#5b6472]">
                Every search runs directly in PostgreSQL via parameterized
                queries—no client-side dataset downloads.
              </p>
            </div>

            <div className="rounded-lg border border-[#e2e0d8] bg-white p-5 shadow-xs">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md bg-[#7b1113]/10 text-[#7b1113]">
                <Filter className="h-5 w-5" />
              </div>
              <h2 className="font-serif-academic text-base font-bold text-[#1e293b]">
                Combined Inventory Filters
              </h2>
              <p className="mt-1.5 text-sm text-[#5b6472]">
                Narrow results simultaneously by Item Type, Collection,
                Location, Publication Year, Report Date, and Floating Item.
              </p>
            </div>

            <div className="rounded-lg border border-[#e2e0d8] bg-white p-5 shadow-xs">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-md bg-[#7b1113]/10 text-[#7b1113]">
                <Layers className="h-5 w-5" />
              </div>
              <h2 className="font-serif-academic text-base font-bold text-[#1e293b]">
                Server-Side Pagination &amp; Sorting
              </h2>
              <p className="mt-1.5 text-sm text-[#5b6472]">
                Sort across Title, Author, Publication Year, or Item Count while
                retrieving only the active page slice.
              </p>
            </div>
          </div>

          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif-academic text-xl font-bold text-[#1e293b] flex items-center gap-2">
                <BookMarked className="h-5 w-5 text-[#7b1113]" />
                <span>Catalog Search Scopes</span>
              </h2>
              <Link
                href="/search"
                className="text-sm font-semibold text-[#7b1113] hover:underline"
              >
                Open Full Search &amp; Filters &rarr;
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {SEARCH_GUIDES.map((guide) => (
                <Link
                  key={guide.field}
                  href={`/search?field=${guide.field}`}
                  className="rounded-lg border border-[#e2e0d8] bg-white p-4 hover:border-[#7b1113]/60 hover:shadow-sm transition-all"
                >
                  <p className="text-sm font-bold text-[#7b1113]">
                    {guide.title}
                  </p>
                  <p className="mt-1 text-xs text-[#5b6472]">
                    {guide.description}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
