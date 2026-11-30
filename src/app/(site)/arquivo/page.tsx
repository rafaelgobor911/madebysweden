import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { MONTHS } from "@/lib/content/format";
import { archiveMonths } from "@/lib/content/queries";
import { alternatesFor } from "@/lib/seo/metadata";

export const metadata: Metadata = { title: "Arquivo", alternates: alternatesFor("/arquivo") };

export default async function ArchivePage() {
  const months = await archiveMonths();
  const years = [...new Set(months.map((m) => m.year))];
  return (
    <>
      <PageHeader title="Arquivo" lead="Tudo o que já foi publicado, mês a mês." />
      <Wrap className="grid gap-10 pb-16">
        {years.length === 0 && <EmptyState title="Nada publicado ainda" />}
        {years.map((year) => (
          <section
            key={year}
            aria-labelledby={`ano-${year}`}
            className="grid gap-3 border-t-2 border-foreground pt-4"
          >
            <h2 id={`ano-${year}`} className="text-title tabular-nums">
              {year}
            </h2>
            <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {months
                .filter((m) => m.year === year)
                .map((m) => (
                  <li key={m.month} className="border-t border-border">
                    <Link
                      href={`/arquivo/${m.year}/${String(m.month).padStart(2, "0")}`}
                      className="flex min-h-12 items-center justify-between font-bold capitalize hover:text-primary"
                    >
                      {MONTHS[m.month - 1]}
                      <span className="text-meta font-normal text-muted-foreground tabular-nums">
                        {m.count}
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </Wrap>
    </>
  );
}
