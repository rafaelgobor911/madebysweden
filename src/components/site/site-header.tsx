import { Menu, Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { mainNav, site } from "@/lib/site";

import { AccountLink, AccountLinkFallback } from "./account-link";
import { EcosystemBar } from "./ecosystem-bar";
import { ThemeToggle } from "./theme-toggle";
import { Wordmark } from "./wordmark";

const navLink = "inline-flex min-h-10 items-center text-[0.9375rem] font-bold hover:text-primary";

/**
 * Site header: ecosystem bar, wordmark, main navigation, search, theme and sign-in.
 * On phones the navigation lives in a <details> disclosure (works without JavaScript).
 */
export function SiteHeader({ current = "mbs" }: { current?: "mbs" | "forum" }) {
  return (
    <>
      <EcosystemBar current={current} />
      <header className="border-b-2 border-foreground">
        <div className="mx-auto flex min-h-20 w-full max-w-[76rem] items-center justify-between gap-4 px-4 sm:px-8">
          <Link
            href="/"
            aria-label={`${site.name}: página inicial`}
            className="inline-flex min-h-11 items-center"
          >
            <Wordmark />
          </Link>

          <nav aria-label="Principal" className="hidden lg:block">
            <ul className="flex gap-7">
              {mainNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={navLink}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-1">
            <Link
              href="/busca"
              aria-label="Buscar"
              className="inline-flex size-11 items-center justify-center hover:bg-granite"
            >
              <Search className="size-5" aria-hidden />
            </Link>
            <ThemeToggle />
            <Suspense fallback={<AccountLinkFallback variant="header" />}>
              <AccountLink variant="header" />
            </Suspense>
            <details className="group relative lg:hidden">
              <summary className="inline-flex h-11 cursor-pointer list-none items-center gap-2 border-2 border-foreground px-3 font-bold [&::-webkit-details-marker]:hidden">
                <Menu className="size-5" aria-hidden />
                Menu
              </summary>
              <div className="absolute top-[calc(100%+0.5rem)] right-0 z-30 w-64 border-2 border-foreground bg-background">
                <ul>
                  {[...mainNav, { label: "Fórum", href: "/forum" }].map((item) => (
                    <li key={item.href} className="border-t border-border first:border-t-0">
                      <Link
                        href={item.href}
                        className="flex min-h-12 items-center px-4 font-bold hover:bg-granite"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                  <li className="border-t border-border">
                    <Suspense fallback={<AccountLinkFallback variant="menu" />}>
                      <AccountLink variant="menu" />
                    </Suspense>
                  </li>
                </ul>
              </div>
            </details>
          </div>
        </div>
      </header>
    </>
  );
}
