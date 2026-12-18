"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Loader2, Lock, ShieldCheck } from "lucide-react";
import { adminLogin, ApiError } from "@/lib/api";
import { BackendStatusBanner } from "@/components/SnapshotBanner";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBackendOffline, setIsBackendOffline] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setIsBackendOffline(false);

    try {
      await adminLogin(username.trim(), password);
      router.push("/admin/imports");
    } catch (err) {
      if (err instanceof ApiError) {
        setIsBackendOffline(err.isNetworkError);
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Unable to sign in. Please try again.");
      }
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#1e293b] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center text-white">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-[#7b1113] border border-[#c69214]/50">
            <ShieldCheck className="h-6 w-6 text-[#f3e5ab]" />
          </div>
          <h1 className="font-serif-academic text-2xl font-bold">
            LIBRA Administrator Portal
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            Restricted access for CSV dataset ingestion and database monitoring
          </p>
        </div>

        <div className="rounded-lg border border-slate-700 bg-white p-6 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Administrator Username
              </label>
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#7b1113] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#7b1113] focus:outline-none"
              />
            </div>

            {errorMsg && isBackendOffline && (
              <BackendStatusBanner message={errorMsg} />
            )}

            {errorMsg && !isBackendOffline && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#7b1113] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5c0c0e] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Authenticating...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Sign In to Admin Portal
                </>
              )}
            </button>
          </form>
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Public Library Catalog
          </Link>
        </div>
      </div>
    </div>
  );
}
