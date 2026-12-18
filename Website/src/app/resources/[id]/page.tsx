"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Calendar, Loader2, MapPin } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import {
  BackendStatusBanner,
  SnapshotBanner,
} from "@/components/SnapshotBanner";
import { ApiError, fetchResourceById } from "@/lib/api";
import type { InventoryRecord } from "@/lib/types";

export default function ResourceDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || "";
  const [record, setRecord] = useState<InventoryRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBackendOffline, setIsBackendOffline] = useState(false);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setLoading(true);
    setErrorMsg(null);
    setIsBackendOffline(false);

    fetchResourceById(id, controller.signal)
      .then((data) => {
        setRecord(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (err instanceof ApiError) {
          setIsBackendOffline(err.isNetworkError);
          setErrorMsg(err.message);
        } else {
          setErrorMsg("Unable to load resource details.");
        }
        setLoading(false);
      });

    return () => controller.abort();
  }, [id]);

  const subjectTags = record?.subjects
    ? record.subjects
        .split(/[;|,]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar compact />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between">
          <Link
            href="/search"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7b1113] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Search Results
          </Link>
        </div>

        <SnapshotBanner />

        {loading && (
          <div className="flex items-center gap-3 rounded-lg border border-[#e2e0d8] bg-white p-8 text-sm text-[#5b6472]">
            <Loader2 className="h-5 w-5 animate-spin text-[#7b1113]" />
            <span>Loading bibliographic &amp; inventory snapshot details...</span>
          </div>
        )}

        {!loading && errorMsg && isBackendOffline && (
          <BackendStatusBanner message={errorMsg} />
        )}

        {!loading && errorMsg && !isBackendOffline && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-900">
            {errorMsg}
          </div>
        )}

        {!loading && record && (
          <div className="space-y-6">
            {/* Bibliographic Header Card */}
            <section className="rounded-lg border border-[#e2e0d8] bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded bg-[#7b1113]/10 px-2.5 py-1 font-semibold text-[#7b1113]">
                  <BookOpen className="h-3.5 w-3.5" />
                  Record #{record.id}
                </span>
                {record.bib_num !== null && (
                  <span className="rounded bg-[#f1efe9] px-2.5 py-1 font-mono font-semibold text-[#1e293b]">
                    BibNum: {String(record.bib_num)}
                  </span>
                )}
              </div>

              <h1 className="mt-3 font-serif-academic text-2xl font-bold text-[#1e293b] sm:text-3xl">
                {record.title || "(Untitled Resource)"}
              </h1>

              <p className="mt-2 text-base text-[#5b6472]">
                By{" "}
                <span className="font-semibold text-[#1e293b]">
                  {record.author || "Author not specified"}
                </span>
              </p>

              <dl className="mt-6 grid gap-4 border-t border-[#e2e0d8] pt-5 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-[#5b6472]">
                    Publisher
                  </dt>
                  <dd className="mt-1 text-[#1e293b]">
                    {record.publisher || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-[#5b6472]">
                    Publication Year (Raw)
                  </dt>
                  <dd className="mt-1 text-[#1e293b]">
                    {record.publication_year || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-[#5b6472]">
                    ISBN(s)
                  </dt>
                  <dd className="mt-1 font-mono text-[#1e293b]">
                    {record.isbn || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-[#5b6472]">
                    Subjects
                  </dt>
                  <dd className="mt-2 flex flex-wrap gap-2">
                    {subjectTags.length > 0 ? (
                      subjectTags.map((tag, idx) => (
                        <Link
                          key={`${tag}-${idx}`}
                          href={`/search?field=subject&q=${encodeURIComponent(tag)}`}
                          className="rounded-full border border-[#d4d0c5] bg-[#f8f7f4] px-3 py-1 text-xs font-medium text-[#1e293b] hover:border-[#7b1113] hover:text-[#7b1113]"
                        >
                          {tag}
                        </Link>
                      ))
                    ) : (
                      <span className="text-[#5b6472]">—</span>
                    )}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Inventory Snapshot Card */}
            <section className="rounded-lg border border-[#e2e0d8] bg-white p-6 shadow-xs">
              <h2 className="font-serif-academic text-lg font-bold text-[#1e293b]">
                Collection Inventory Snapshot Details
              </h2>
              <p className="mt-1 text-xs text-[#5b6472]">
                Snapshot metrics recorded at the specified ReportDate (historical
                inventory record, not live circulation availability).
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-md border border-[#e2e0d8] bg-[#f8f7f4] p-4">
                  <p className="text-xs font-semibold uppercase text-[#5b6472]">
                    Item Type
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#1e293b]">
                    {record.item_type || "—"}
                  </p>
                  {record.item_type_description && (
                    <p className="mt-0.5 text-xs text-[#5b6472]">
                      {record.item_type_description}
                    </p>
                  )}
                </div>

                <div className="rounded-md border border-[#e2e0d8] bg-[#f8f7f4] p-4">
                  <p className="text-xs font-semibold uppercase text-[#5b6472]">
                    Item Collection
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#1e293b]">
                    {record.item_collection || "—"}
                  </p>
                  {record.item_collection_description && (
                    <p className="mt-0.5 text-xs text-[#5b6472]">
                      {record.item_collection_description}
                    </p>
                  )}
                </div>

                <div className="rounded-md border border-[#e2e0d8] bg-[#f8f7f4] p-4">
                  <p className="flex items-center gap-1 text-xs font-semibold uppercase text-[#5b6472]">
                    <MapPin className="h-3.5 w-3.5" />
                    Item Location
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#1e293b]">
                    {record.item_location || "—"}
                  </p>
                </div>

                <div className="rounded-md border border-[#e2e0d8] bg-[#f8f7f4] p-4">
                  <p className="text-xs font-semibold uppercase text-[#5b6472]">
                    Floating Item
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#1e293b]">
                    {record.floating_item || "No / Unspecified"}
                  </p>
                </div>

                <div className="rounded-md border border-[#e2e0d8] bg-[#f8f7f4] p-4">
                  <p className="flex items-center gap-1 text-xs font-semibold uppercase text-[#5b6472]">
                    <Calendar className="h-3.5 w-3.5" />
                    Report Date (Snapshot)
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold text-[#1e293b]">
                    {record.report_date || "—"}
                  </p>
                </div>

                <div className="rounded-md border border-[#e5d29c] bg-[#fdf6e3] p-4">
                  <p className="text-xs font-semibold uppercase text-[#7a5812]">
                    Snapshot Item Count
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[#1e293b]">
                    {record.item_count ?? "—"}
                  </p>
                  <p className="text-[11px] text-[#7a5812]">
                    Historical inventory quantity only
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
