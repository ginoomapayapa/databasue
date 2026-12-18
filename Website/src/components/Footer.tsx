import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[#e2e0d8] bg-white py-6 text-xs text-[#5b6472]">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-semibold text-[#1e293b]">
            LIBRA – Library Indexing and Book Resource Access
          </p>
          <p>
            PostgreSQL-backed OPAC using the Seattle Library Collection Inventory
            snapshot dataset. Local LAN deployment.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" className="hover:text-[#7b1113] underline-offset-2 hover:underline">
            Search Home
          </Link>
          <Link href="/search" className="hover:text-[#7b1113] underline-offset-2 hover:underline">
            Catalog Search
          </Link>
          <Link href="/admin/login" className="hover:text-[#7b1113] underline-offset-2 hover:underline">
            Administrator Login
          </Link>
        </div>
      </div>
    </footer>
  );
}
