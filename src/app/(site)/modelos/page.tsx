import type { Metadata } from "next";
import Link from "next/link";

import { Photo } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";

export const metadata: Metadata = { title: "Modelos" };

const GROUPS = [
  { name: "Linha atual", models: ["XC40", "XC60", "XC90", "S60", "V60", "S90"] },
  { name: "Elétricos", models: ["EX30", "EX40", "EC40", "EX90", "ES90"] },
  { name: "Linha 2000–2018", models: ["V40", "C30", "S40", "V50", "S80", "XC70"] },
  { name: "Clássicos", models: ["240", "740", "850", "940", "C70"] },
];

export default function ModelsPage() {
  return (
    <>
      <PageHeader
        title="Modelos"
        lead="Cada modelo tem um hub com ficha, gerações, notícias, discussões do fórum e carros à venda no Buy My Volvo."
      />
      <Wrap className="grid gap-12 pb-16">
        {GROUPS.map((g) => (
          <section
            key={g.name}
            aria-labelledby={`g-${g.name}`}
            className="grid gap-4 border-t-2 border-foreground pt-4"
          >
            <h2 id={`g-${g.name}`} className="text-title">
              {g.name}
            </h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {g.models.map((m) => (
                <li key={m}>
                  <Link href={`/modelos/${m.toLowerCase()}`} className="group grid gap-2">
                    <Photo
                      name={m}
                      ratio="4/3"
                      size="sm"
                      className="group-hover:bg-pine-soft [&>span]:text-[2.75rem]"
                    />
                    <span className="font-bold group-hover:text-primary">{m}</span>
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
