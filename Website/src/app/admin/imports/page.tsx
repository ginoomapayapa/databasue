"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Play,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { BackendStatusBanner } from "@/components/SnapshotBanner";
import {
  ApiError,
  fetchImportBatchStatus,
  formatBytes,
  startImportBatch,
  uploadCsvInChunks,
} from "@/lib/api";
import {
  EXPECTED_CSV_HEADERS,
  type ImportBatch,
  type ImportMode,
  type UploadInspection,
} from "@/lib/types";

export default function AdminImportsPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedBytes, setUploadedBytes] = useState(0);
  const [inspection, setInspection] = useState<UploadInspection | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("APPEND");
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [startingImport, setStartingImport] = useState(false);
  const [activeBatch, setActiveBatch] = useState<ImportBatch | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBackendOffline, setIsBackendOffline] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (
      !activeBatch ||
      activeBatch.status === "COMPLETED" ||
      activeBatch.status === "FAILED"
    ) {
      return;
    }

    const timer = window.setInterval(async () => {
      try {
        const updated = await fetchImportBatchStatus(activeBatch.id);
        setActiveBatch(updated);
      } catch {
        // Ignore transient polling error
      }
    }, 2000);

    return () => window.clearInterval(timer);
  }, [activeBatch]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] || null;
    setSelectedFile(file);
    setInspection(null);
    setActiveBatch(null);
    setErrorMsg(null);
    setIsBackendOffline(false);
    setUploadedBytes(0);
    setAllowDuplicate(false);
  }

  async function handleUpload() {
    if (!selectedFile) return;
    const controller = new AbortController();
    abortRef.current = controller;

    setUploading(true);
    setUploadedBytes(0);
    setInspection(null);
    setErrorMsg(null);
    setIsBackendOffline(false);

    try {
      const result = await uploadCsvInChunks(
        selectedFile,
        (bytes) => setUploadedBytes(bytes),
        controller.signal
      );
      setInspection(result);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setErrorMsg("CSV upload was cancelled.");
      } else if (err instanceof ApiError) {
        setIsBackendOffline(err.isNetworkError);
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Failed to upload CSV file.");
      }
    } finally {
      setUploading(false);
      abortRef.current = null;
    }
  }

  function handleCancelUpload() {
    abortRef.current?.abort();
  }

  async function handleStartImport() {
    if (!inspection) return;
    if (inspection.is_duplicate && !allowDuplicate) {
      setErrorMsg(
        "Duplicate file detected by SHA-256. Check the override option to proceed."
      );
      return;
    }

    setStartingImport(true);
    setErrorMsg(null);
    setIsBackendOffline(false);

    try {
      const batch = await startImportBatch({
        upload_id: inspection.upload_id,
        import_mode: importMode,
        allow_duplicate: allowDuplicate,
      });
      setActiveBatch(batch);
    } catch (err) {
      if (err instanceof ApiError) {
        setIsBackendOffline(err.isNetworkError);
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Failed to start import job.");
      }
    } finally {
      setStartingImport(false);
    }
  }

  const uploadPercent =
    selectedFile && selectedFile.size > 0
      ? Math.min(100, Math.round((uploadedBytes / selectedFile.size) * 100))
      : 0;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif-academic text-2xl font-bold text-slate-900">
              CSV Upload &amp; Database Import
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Stream large CSV datasets (~5 GB) directly to staging storage,
              inspect headers and sample rows, and commit via PostgreSQL{" "}
              <code className="font-mono font-semibold">COPY</code>.
            </p>
          </div>
          <Link
            href="/admin/history"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            View Import History &rarr;
          </Link>
        </div>

        {errorMsg && isBackendOffline && (
          <BackendStatusBanner message={errorMsg} />
        )}

        {errorMsg && !isBackendOffline && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Step 1: File Selection & Chunked Upload */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">
            Step 1: Select &amp; Stream CSV to Staging
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Files are uploaded in bounded chunks so neither the browser nor
            server buffers the full ~5 GB CSV in RAM.
          </p>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
            <label className="flex flex-1 cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-4 hover:border-[#7b1113]">
              <UploadCloud className="h-6 w-6 shrink-0 text-[#7b1113]" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">
                  {selectedFile
                    ? selectedFile.name
                    : "Choose Seattle Library Collection CSV file (.csv)"}
                </p>
                <p className="text-xs text-slate-500">
                  {selectedFile
                    ? `Selected size: ${formatBytes(selectedFile.size)}`
                    : "Click to browse local filesystem"}
                </p>
              </div>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                disabled={uploading}
                className="sr-only"
              />
            </label>

            <div className="flex items-center gap-2">
              {!uploading ? (
                <button
                  type="button"
                  disabled={!selectedFile}
                  onClick={handleUpload}
                  className="inline-flex items-center gap-2 rounded-md bg-[#7b1113] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5c0c0e] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  <UploadCloud className="h-4 w-4" />
                  Upload to Staging
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="inline-flex items-center gap-2 rounded-md border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  Cancel Upload
                </button>
              )}
            </div>
          </div>

          {(uploading || uploadedBytes > 0) && selectedFile && (
            <div className="mt-4 space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <span>
                  {uploading ? "Streaming chunks..." : "Upload transfer complete"}
                </span>
                <span>
                  {formatBytes(uploadedBytes)} / {formatBytes(selectedFile.size)}{" "}
                  ({uploadPercent}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-[#7b1113] transition-all"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
            </div>
          )}
        </section>

        {/* Step 2: Inspection & Sample Preview */}
        {inspection && (
          <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <FileSpreadsheet className="h-5 w-5 text-[#7b1113]" />
                <span>Step 2: File Inspection &amp; Header Validation</span>
              </h2>
              <span className="rounded bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-700">
                SHA-256: {inspection.file_sha256.slice(0, 16)}...
              </span>
            </div>

            <dl className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-4">
              <div>
                <dt className="font-semibold text-slate-500">Filename</dt>
                <dd className="mt-0.5 font-mono text-slate-900 truncate">
                  {inspection.filename}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Size</dt>
                <dd className="mt-0.5 text-slate-900">
                  {formatBytes(inspection.file_size_bytes)}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Encoding</dt>
                <dd className="mt-0.5 font-mono text-slate-900">
                  {inspection.encoding}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-500">Delimiter</dt>
                <dd className="mt-0.5 font-mono text-slate-900">
                  {JSON.stringify(inspection.delimiter)}
                </dd>
              </div>
            </dl>

            {inspection.is_duplicate && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div className="space-y-2">
                    <p className="font-semibold">
                      Duplicate Dataset Detected (Matches Completed Batch #
                      {inspection.duplicate_batch_id ?? "—"})
                    </p>
                    <p className="text-xs">
                      A file with this exact SHA-256 checksum has already been
                      imported. To prevent accidental duplicate rows, re-import
                      is blocked unless explicitly overridden.
                    </p>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allowDuplicate}
                        onChange={(e) => setAllowDuplicate(e.target.checked)}
                        className="rounded border-amber-400"
                      />
                      Allow duplicate re-import anyway
                    </label>
                  </div>
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Detected CSV Headers ({inspection.detected_headers.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {inspection.detected_headers.map((header) => {
                  const expected = EXPECTED_CSV_HEADERS.includes(header);
                  return (
                    <span
                      key={header}
                      className={`rounded px-2 py-0.5 font-mono text-xs ${
                        expected
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : "bg-slate-100 text-slate-700 border border-slate-200"
                      }`}
                    >
                      {header}
                    </span>
                  );
                })}
              </div>
              {inspection.missing_required_headers.length > 0 && (
                <p className="mt-2 text-xs font-semibold text-red-700">
                  Missing expected columns:{" "}
                  {inspection.missing_required_headers.join(", ")}
                </p>
              )}
            </div>

            {inspection.sample_rows.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Sample Preview ({inspection.sample_rows.length} rows)
                </p>
                <div className="overflow-x-auto rounded-md border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-xs">
                    <thead className="bg-slate-100">
                      <tr>
                        {inspection.detected_headers.map((h) => (
                          <th
                            key={h}
                            className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-700"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {inspection.sample_rows.map((row, idx) => (
                        <tr key={idx}>
                          {inspection.detected_headers.map((h) => (
                            <td
                              key={h}
                              className="max-w-xs truncate px-3 py-1.5 font-mono text-slate-700"
                              title={row[h] || ""}
                            >
                              {row[h] || "—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Step 3: Import Mode & Execution */}
            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-sm font-bold text-slate-900">
                Step 3: Choose Import Mode &amp; Start Ingestion
              </h3>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label
                  className={`cursor-pointer rounded-lg border p-4 ${
                    importMode === "APPEND"
                      ? "border-[#7b1113] bg-[#7b1113]/5"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="import_mode"
                      checked={importMode === "APPEND"}
                      onChange={() => setImportMode("APPEND")}
                    />
                    <span className="text-sm font-bold text-slate-900">
                      APPEND (Add Snapshot Batch)
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Keeps existing records and inserts newly validated rows under
                    a new batch ID.
                  </p>
                </label>

                <label
                  className={`cursor-pointer rounded-lg border p-4 ${
                    importMode === "REPLACE"
                      ? "border-[#7b1113] bg-[#7b1113]/5"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="import_mode"
                      checked={importMode === "REPLACE"}
                      onChange={() => setImportMode("REPLACE")}
                    />
                    <span className="text-sm font-bold text-slate-900">
                      REPLACE (Safe Atomic Swap)
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Stages and validates in isolation first; existing valid
                    records remain untouched if replacement fails.
                  </p>
                </label>
              </div>

              <div className="mt-4 flex items-center justify-end">
                <button
                  type="button"
                  disabled={
                    startingImport ||
                    inspection.missing_required_headers.length > 0 ||
                    (inspection.is_duplicate && !allowDuplicate)
                  }
                  onClick={handleStartImport}
                  className="inline-flex items-center gap-2 rounded-md bg-[#7b1113] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5c0c0e] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  {startingImport ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Starting Import...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      Start PostgreSQL Import
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Active Import Batch Status */}
        {activeBatch && (
          <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Import Batch #{activeBatch.id} Status
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  activeBatch.status === "COMPLETED"
                    ? "bg-emerald-100 text-emerald-800"
                    : activeBatch.status === "FAILED"
                      ? "bg-red-100 text-red-800"
                      : "bg-amber-100 text-amber-800"
                }`}
              >
                {activeBatch.status === "COMPLETED" && (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {activeBatch.status !== "COMPLETED" &&
                  activeBatch.status !== "FAILED" && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                {activeBatch.status}
              </span>
            </div>

            <dl className="mt-4 grid gap-4 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-slate-500">Mode</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {activeBatch.import_mode}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Total Rows Processed</dt>
                <dd className="mt-0.5 font-mono font-bold text-slate-900">
                  {activeBatch.total_rows?.toLocaleString() ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Inserted Rows</dt>
                <dd className="mt-0.5 font-mono font-bold text-emerald-700">
                  {activeBatch.inserted_rows?.toLocaleString() ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Rejected Rows</dt>
                <dd className="mt-0.5 font-mono font-bold text-red-700">
                  {activeBatch.rejected_rows?.toLocaleString() ?? "—"}
                </dd>
              </div>
            </dl>

            {activeBatch.error_summary && (
              <p className="mt-3 rounded bg-red-50 p-3 text-xs text-red-800">
                {activeBatch.error_summary}
              </p>
            )}
          </section>
        )}
      </div>
    </AdminShell>
  );
}
