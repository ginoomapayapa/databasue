import { Info, AlertTriangle } from "lucide-react";

export function SnapshotBanner() {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-[#e5d29c] bg-[#fdf6e3] px-4 py-3 text-xs sm:text-sm text-[#5c4410]"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9c6f10]" />
      <p>
        <strong className="font-semibold">Inventory Snapshot Notice:</strong>{" "}
        Displayed <code className="font-mono font-semibold">ItemCount</code>{" "}
        and <code className="font-mono font-semibold">ReportDate</code> values
        represent historical Seattle Library inventory snapshot quantities and{" "}
        <strong>do not</strong> reflect live shelf or borrowing availability.
      </p>
    </div>
  );
}

export function BackendStatusBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Backend Connection Required</p>
            <p className="mt-1 text-amber-900">{message}</p>
            <p className="mt-1 text-xs text-amber-800">
              All searches, filters, sorting, and pagination execute directly in
              PostgreSQL via the FastAPI service (
              <code className="font-mono">/api/v1/*</code>).
            </p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
          >
            Retry Connection
          </button>
        )}
      </div>
    </div>
  );
}
