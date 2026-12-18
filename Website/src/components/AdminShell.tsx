"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Database,
  FileUp,
  History,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { clearAdminToken, getAdminToken, verifyAdminSession } from "@/lib/api";

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [username, setUsername] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    async function checkAuth() {
      const token = getAdminToken();
      if (!token) {
        if (active) {
          setChecking(false);
          router.replace("/admin/login");
        }
        return;
      }

      try {
        const res = await verifyAdminSession();
        if (active) {
          setUsername(res.username);
          setChecking(false);
        }
      } catch {
        // If backend is offline vs unauthorized: if token exists and backend unreachable,
        // keep user on page so they see the backend offline alert rather than looping to login.
        if (active) {
          setChecking(false);
        }
      }
    }
    checkAuth();
    return () => {
      active = false;
    };
  }, [router]);

  function handleLogout() {
    clearAdminToken();
    router.push("/admin/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f3f4f6]">
      <header className="border-b-4 border-[#c69214] bg-[#1e293b] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#7b1113] text-[#f3e5ab]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif-academic text-lg font-bold">
                  LIBRA Admin
                </span>
                <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-[#f3e5ab]">
                  Dataset &amp; Import Management
                </span>
              </div>
              {username && (
                <p className="text-xs text-slate-300">
                  Signed in as <span className="font-semibold">{username}</span>
                </p>
              )}
            </div>
          </div>

          <nav
            aria-label="Admin Navigation"
            className="flex flex-wrap items-center gap-2 text-sm"
          >
            <Link
              href="/admin/imports"
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
                pathname === "/admin/imports"
                  ? "bg-[#7b1113] text-white"
                  : "text-slate-200 hover:bg-white/10"
              }`}
            >
              <FileUp className="h-4 w-4" />
              <span>CSV Upload &amp; Import</span>
            </Link>
            <Link
              href="/admin/history"
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors ${
                pathname === "/admin/history"
                  ? "bg-[#7b1113] text-white"
                  : "text-slate-200 hover:bg-white/10"
              }`}
            >
              <History className="h-4 w-4" />
              <span>Import History &amp; DB Stats</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded border border-slate-600 px-3 py-1.5 text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Public OPAC</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded border border-red-400/40 bg-red-950/40 px-3 py-1.5 text-red-200 hover:bg-red-900/60 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {checking ? (
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
            <Database className="h-5 w-5 animate-pulse text-[#7b1113]" />
            <span>Verifying administrator session...</span>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
