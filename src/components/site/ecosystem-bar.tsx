import Link from "next/link";

import { ecosystem } from "@/lib/site";

/** The ecosystem's global menu, identical on every site of the family (plan, 4.8). */
export function EcosystemBar({ current = "mbs" }: { current?: "mbs" | "forum" | "bmv" }) {
  return (
    <nav aria-label="Ecossistema" className="bg-ink text-on-ink-muted">
      <ul className="mx-auto flex w-full max-w-[76rem] gap-1 px-4 text-[0.8125rem] font-medium sm:px-8">
        {ecosystem.map((item) => {
          const isCurrent = item.id === current;
          const className = `inline-flex min-h-11 items-center px-2 hover:text-on-ink sm:min-h-9 ${
            isCurrent ? "text-on-ink underline decoration-2 underline-offset-[6px]" : ""
          }`;
          return (
            <li key={item.id}>
              {item.href.startsWith("/") ? (
                <Link
                  href={item.href}
                  className={className}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  {item.label}
                </Link>
              ) : (
                <a href={item.href} className={className}>
                  {item.label}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
