import type { Metadata } from "next";

import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: { default: "Painel", template: `%s | Painel ${site.name}` },
  robots: { index: false, follow: false },
};

/** The admin panel has its own chrome (no site header or footer). */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-svh flex-1 flex-col bg-background">{children}</div>;
}
