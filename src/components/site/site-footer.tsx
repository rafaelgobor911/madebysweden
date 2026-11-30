import Link from "next/link";

import { CookiePreferencesButton } from "@/components/analytics/analytics";
import { publicEnv } from "@/lib/env/public";
import { bmvLinks, footerNav, site } from "@/lib/site";

import { Wordmark } from "./wordmark";

const linkClass =
  "inline-flex min-h-11 items-center underline-offset-4 hover:text-on-ink hover:underline sm:min-h-9";

/** Footer with the mandatory independence notice (every page). */
export function SiteFooter() {
  return (
    <footer className="bg-ink text-on-ink-muted">
      <div className="mx-auto grid w-full max-w-[76rem] gap-8 px-4 py-12 sm:px-8 md:grid-cols-[1fr_2fr]">
        <div className="grid content-start gap-4">
          <Link href="/" className="text-on-ink" aria-label={`${site.name}: página inicial`}>
            <Wordmark />
          </Link>
          <p className="text-meta">
            <a href={site.instagram.url} className={linkClass}>
              Instagram @{site.instagram.handle}
            </a>
          </p>
        </div>
        <div className="grid content-start gap-6">
          <nav aria-label="Rodapé">
            <ul className="flex flex-wrap gap-x-6 text-meta">
              {footerNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <a href={bmvLinks.home} className={linkClass}>
                  Buy My Volvo: Volvo à venda
                </a>
              </li>
              {publicEnv.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
                <li>
                  <CookiePreferencesButton className={`${linkClass} cursor-pointer`} />
                </li>
              )}
            </ul>
          </nav>
          <p className="max-w-3xl text-meta" data-testid="independence-notice">
            {site.independenceNotice}
          </p>
        </div>
      </div>
    </footer>
  );
}
