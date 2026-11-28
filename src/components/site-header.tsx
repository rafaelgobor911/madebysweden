import Link from "next/link";

import { ecosystem, site } from "@/lib/site";

const navLink =
  "inline-flex h-11 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:h-9";

/** Skeleton header (Phase 0): wordmark and the ecosystem's global menu. Designed in Phase 1. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex h-11 items-center text-[0.95rem] font-semibold tracking-tight text-foreground"
          aria-label={`${site.name}: página inicial`}
        >
          {site.name}
        </Link>
        <nav aria-label="Ecossistema">
          <ul className="flex items-center gap-1">
            {ecosystem
              .filter((item) => item.id !== "mbs")
              .map((item) => (
                <li key={item.id}>
                  {item.href.startsWith("/") ? (
                    <Link href={item.href} className={navLink}>
                      {item.label}
                    </Link>
                  ) : (
                    <a href={item.href} className={navLink}>
                      {item.label}
                    </a>
                  )}
                </li>
              ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
