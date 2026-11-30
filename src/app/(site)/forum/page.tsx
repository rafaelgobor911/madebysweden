import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { SectionHeading } from "@/components/mbs/bits";
import { CategoryRow, TopicRow } from "@/components/mbs/forum";
import { PageHeader, Section, Wrap } from "@/components/mbs/layout";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listSections, listTopics } from "@/lib/forum/queries";
import { alternatesFor } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Fórum",
  alternates: alternatesFor("/forum"),
  description:
    "Fórum de donos de Volvo no Brasil: experiência por modelo, dúvidas técnicas por motor e plataforma, projetos e encontros.",
};

/** Forum index: sections and categories (structure approved on 28/11/2026). */
export default function ForumPage() {
  return (
    <>
      <PageHeader
        title="Fórum"
        lead="Experiência de dono por modelo, dúvidas técnicas por motor e plataforma, projetos e encontros."
      />
      <Wrap className="grid gap-4 pb-4 md:grid-cols-[1fr_auto] md:items-end">
        <form action="/forum/busca" role="search" className="grid gap-1.5">
          <label htmlFor="forum-q" className="text-sm font-bold">
            Buscar no fórum
          </label>
          <div className="flex">
            <Input id="forum-q" name="q" placeholder="Ex.: ERAD XC60 T8" className="border-r-0" />
            <button type="submit" className={buttonVariants({ variant: "outline" })}>
              Buscar
            </button>
          </div>
        </form>
        <Link href="/forum/novo" className={buttonVariants({ size: "lg" })}>
          Novo tópico
        </Link>
      </Wrap>
      <Suspense fallback={<div className="min-h-svh" />}>
        <ForumIndex />
      </Suspense>
    </>
  );
}

async function ForumIndex() {
  const [sections, recent] = await Promise.all([listSections(), listTopics({ pageSize: 6 })]);
  return (
    <>
      <Section labelledBy="h-recentes">
        <SectionHeading id="h-recentes" title="Movimento recente" />
        <ul>
          {recent.items.map((t) => (
            <TopicRow key={t.id} topic={t} />
          ))}
        </ul>
      </Section>

      {sections.map((s) => (
        <Section key={s.id} labelledBy={`h-secao-${s.id}`}>
          <div className="grid gap-1">
            <h2 id={`h-secao-${s.id}`} className="text-title">
              {s.name}
            </h2>
            {s.description && <p className="text-muted-foreground">{s.description}</p>}
          </div>
          <ul>
            {s.categories.map((c) => (
              <CategoryRow key={c.id} category={c} />
            ))}
          </ul>
        </Section>
      ))}

      <Section labelledBy="h-classificados">
        <div className="grid gap-1">
          <h2 id="h-classificados" className="text-title">
            Classificados
          </h2>
          <p className="text-muted-foreground">Peças e acessórios. Carros ficam no Buy My Volvo.</p>
        </div>
        <p>
          <Link href="/pecas" className="font-bold underline underline-offset-4">
            Ver peças e acessórios
          </Link>
        </p>
      </Section>
    </>
  );
}
