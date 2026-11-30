import type { Metadata } from "next";
import Link from "next/link";

import { Photo } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { listModels, type ModelSummary } from "@/lib/content/queries";
import { FAMILY_LABEL } from "@/lib/taxonomy/extra";
import { alternatesFor } from "@/lib/seo/metadata";

export const metadata: Metadata = { title: "Modelos", alternates: alternatesFor("/modelos") };

const ORDER: ModelSummary["family"][] = ["atual", "eletricos", "2000-2018", "classicos"];

export default async function ModelsPage() {
  const models = (await listModels()).filter((m) => m.brazil);
  return (
    <>
      <PageHeader
        title="Modelos"
        lead="Cada modelo tem um hub com ficha, gerações, notícias, discussões do fórum e carros à venda no Buy My Volvo."
      />
      <Wrap className="grid gap-12 pb-16">
        {ORDER.map((family) => (
          <section
            key={family}
            aria-labelledby={`g-${family}`}
            className="grid gap-4 border-t-2 border-foreground pt-4"
          >
            <h2 id={`g-${family}`} className="text-title">
              {FAMILY_LABEL[family]}
            </h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {models
                .filter((m) => m.family === family)
                .map((m) => (
                  <li key={m.id}>
                    <Link href={`/modelos/${m.id}`} className="group grid gap-2">
                      <Photo
                        name={m.name.split(" ")[0]!}
                        ratio="4/3"
                        size="sm"
                        className="group-hover:bg-pine-soft [&>span]:text-[2.75rem]"
                      />
                      <span className="font-bold group-hover:text-primary">{m.name}</span>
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
