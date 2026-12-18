import Link from "next/link";
import { BookOpen, ShieldCheck } from "lucide-react";

interface NavbarProps {
  compact?: boolean;
}

export function Navbar({ compact = false }: NavbarProps) {
  return (
    <header className="border-b-4 border-[#c69214] bg-[#7b1113] text-white shadow-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-white/10 border border-white/20 group-hover:bg-white/20 transition-colors">
            <BookOpen className="h-5 w-5 text-[#f3e5ab]" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-serif-academic text-xl font-bold tracking-wide text-white">
                LIBRA
              </span>
              {!compact && (
                <span className="hidden text-xs font-medium uppercase tracking-wider text-[#f3e5ab] sm:inline">
                  Online Public Access Catalog
                </span>
              )}
            </div>
            <p className="text-xs text-white/80">
              Library Indexing and Book Resource Access
            </p>
          </div>
        </Link>

        <nav
          aria-label="Primary Navigation"
          className="flex items-center gap-2 sm:gap-4 text-sm"
        >
          <Link
            href="/"
            className="rounded px-3 py-1.5 font-medium text-white/90 hover:bg-white/10 hover:text-white transition-colors"
          >
            Catalog Home
          </Link>
          <Link
            href="/search"
            className="rounded px-3 py-1.5 font-medium text-white/90 hover:bg-white/10 hover:text-white transition-colors"
          >
            Browse &amp; Filter
          </Link>
          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 rounded border border-white/25 bg-[#5c0c0e] px-3 py-1.5 font-medium text-[#f3e5ab] hover:bg-black/25 transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Admin Portal</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
