import { ecosystem, site } from "@/lib/site";

/** 44px tall on phones (touch), plain text links from 640px. */
const linkClass =
  "inline-flex min-h-11 items-center rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:min-h-0";

const bmv = ecosystem.find((item) => item.id === "bmv")!;

/** Skeleton footer (Phase 0). The independence notice is mandatory on every page. */
export function SiteFooter() {
  return (
    <footer className="border-t border-border/70 text-sm text-muted-foreground">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
        <nav aria-label="Rodapé">
          <ul className="flex flex-wrap gap-x-5 sm:gap-y-2">
            <li>
              <a href={site.instagram.url} rel="noopener" className={linkClass}>
                Instagram @{site.instagram.handle}
              </a>
            </li>
            <li>
              <a href={bmv.href} className={linkClass}>
                {bmv.label}: Volvo à venda
              </a>
            </li>
          </ul>
        </nav>
        <p className="max-w-3xl" data-testid="independence-notice">
          {site.independenceNotice}
        </p>
      </div>
    </footer>
  );
}
