import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "LIBRA – Library Indexing and Book Resource Access",
  description:
    "Online Public Access Catalog (OPAC) powered by PostgreSQL for searching and analyzing library collection inventory records.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col antialiased">{children}</body>
    </html>
  );
}
