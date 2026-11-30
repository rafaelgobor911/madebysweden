import type { Metadata, Viewport } from "next";
import { Albert_Sans } from "next/font/google";

import { ThemeProvider } from "@/components/site/theme-provider";
import { publicEnv } from "@/lib/env/public";
import { site } from "@/lib/site";

import "./globals.css";

// Direction "Granito" (D-29): Albert Sans, downloaded at build time and served by this site.
const sans = Albert_Sans({ variable: "--font-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: a comunidade Volvo no Brasil`, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  openGraph: { type: "website", locale: "pt_BR", siteName: site.name },
  alternates: { types: { "application/rss+xml": [{ url: "/feed.xml", title: site.name }] } },
  // Out of search engines until launch (local, preview and staging included).
  robots: publicEnv.NEXT_PUBLIC_ALLOW_INDEXING ? undefined : { index: false, follow: false },
  // Google Search Console: HTML tag verification (the variable holds the token).
  verification: publicEnv.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: publicEnv.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121417" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${sans.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <a
            href="#conteudo"
            className="sr-only z-50 bg-primary px-3 py-2 font-bold text-primary-foreground focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
          >
            Pular para o conteúdo
          </a>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
