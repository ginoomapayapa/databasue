"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  Database,
  HardDrive,
  Loader2,
  RefreshCw,
  Table2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { BackendStatusBanner } from "@/components/SnapshotBanner";
import {
  ApiError,
  fetchDbStats,
  fetchImportHistory,
  fetchRejectedRecords,
  formatBytes,
} from "@/lib/api";
import type { DbStats, ImportBatch, RejectedRecord } from "@/lib/types";

export default function AdminHistoryPage() {
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [stats, setStats] = useState<DbStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBackendOffline, setIsBackendOffline] = useState(false);

  const [selectedBatchId, setSelectedBatchId] = useState<number | null>(null);
  const [rejectedRows, setRejectedRows] = useState<RejectedRecord[]>([]);
  const [loadingRejected, setLoadingRejected] = useState(false);

  async function loadData() {
    setLoading(true);
    setErrorMsg(null);
    setIsBackendOffline(false);

    try {
      const [historyRes, statsRes] = await Promise.all([
        fetchImportHistory(),
        fetchDbStats(),
      ]);
      setBatches(historyRes.batches);
      setStats(statsRes);
    } catch (err) {
      if (err instanceof ApiError) {
        setIsBackendOffline(err.isNetworkError);
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Unable to load import history and database stats.");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function openRejectedModal(batchId: number) {
    setSelectedBatchId(batchId);
    setLoadingRejected(true);
    setRejectedRows([]);
    try {
      const res = await fetchRejectedRecords(batchId, 1, 50);
      setRejectedRows(res.items);
    } catch {
      setRejectedRows([]);
    } finally {
      setLoadingRejected(false);
    }
  }

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif-academic text-2xl font-bold text-slate-900">
              Import History &amp; Database Statistics
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Audit past CSV ingestion batches, inspect rejected records, and
              review basic PostgreSQL storage metrics.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <Link
              href="/admin/imports"
              className="rounded-md bg-[#7b1113] px-3 py-2 text-xs font-semibold text-white hover:bg-[#5c0c0e]"
            >
              + New CSV Import
            </Link>
          </div>
        </div>

        {errorMsg && isBackendOffline && (
          <BackendStatusBanner message={errorMsg} onRetry={loadData} />
        )}

        {errorMsg && !isBackendOffline && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            {errorMsg}
          </div>
        )}

        {/* Basic DB Stats Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={<Table2 className="h-5 w-5 text-[#7b1113]" />}
            label="Total Inventory Rows"
            value={stats ? stats.total_records.toLocaleString() : "—"}
          />
          <StatCard
            icon={<Database className="h-5 w-5 text-[#7b1113]" />}
            label="Database Size"
            value={stats ? stats.database_size_pretty : "—"}
          />
          <StatCard
            icon={<HardDrive className="h-5 w-5 text-[#7b1113]" />}
            label="Table / Index Size"
            value={
              stats
                ? `${stats.table_size_pretty} / ${stats.indexes_size_pretty}`
                : "—"
            }
          />
          <StatCard
            icon={<AlertCircle className="h-5 w-5 text-[#7b1113]" />}
            label="Last Import Status"
            value={stats?.last_import_status || "—"}
          />
        </section>

        {/* Import Batches Table */}
        <section className="rounded-lg border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">
              CSV Import Batches
            </h2>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#7b1113]" />
              Loading import history...
            </div>
          ) : batches.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No import batches recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-left font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Filename</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Inserted</th>
                    <th className="px-4 py-3 text-right">Rejected</th>
                    <th className="px-4 py-3">Started</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        #{b.id}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {b.filename}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {formatBytes(b.file_size_bytes)}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700">
                        {b.import_mode}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-bold ${
                            b.status === "COMPLETED"
                              ? "bg-emerald-100 text-emerald-800"
                              : b.status === "FAILED"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-700">
                        {b.inserted_rows?.toLocaleString() ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-red-700">
                        {b.rejected_rows?.toLocaleString() ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {new Date(b.started_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        {(b.rejected_rows ?? 0) > 0 ? (
                          <button
                            type="button"
                            onClick={() => openRejectedModal(b.id)}
                            className="font-semibold text-[#7b1113] hover:underline cursor-pointer"
                          >
                            View Rejected
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Rejected Records Modal */}
        {selectedBatchId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-[85vh] w-full max-w-4xl overflow-hidden rounded-lg bg-white shadow-xl flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h3 className="font-bold text-slate-900">
                  Rejected Records — Batch #{selectedBatchId}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedBatchId(null)}
                  className="rounded p-1 hover:bg-slate-100 cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5">
                {loadingRejected ? (
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-[#7b1113]" />
                    Loading rejected rows...
                  </div>
                ) : rejectedRows.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No rejected records returned for this batch.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {rejectedRows.map((row) => (
                      <div
                        key={row.id}
                        className="rounded border border-red-200 bg-red-50/50 p-3 text-xs"
                      >
                        <div className="flex justify-between font-semibold text-red-900">
                          <span>Line #{row.line_number}</span>
                          <span>{row.rejection_reason}</span>
                        </div>
                        <pre className="mt-1 overflow-x-auto whitespace-pre-wrap font-mono text-[11px] text-slate-700">
                          {row.raw_payload}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-2 text-xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
