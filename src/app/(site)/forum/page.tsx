import type { Metadata } from "next";
import Link from "next/link";

import { SectionHeading } from "@/components/mbs/bits";
import { CategoryRow, TopicRow } from "@/components/mbs/forum";
import { PageHeader, Section, Wrap } from "@/components/mbs/layout";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { forumGroups, topics } from "@/lib/sample/forum";

export const metadata: Metadata = { title: "Fórum" };

/** Forum index: groups and categories (structure approved on 28/11/2026). */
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

      <Section labelledBy="h-recentes">
        <SectionHeading id="h-recentes" title="Movimento recente" />
        <ul>
          {topics.map((t) => (
            <TopicRow key={t.slug} topic={t} />
          ))}
        </ul>
      </Section>

      {forumGroups.map((g, i) => (
        <Section key={g.name} labelledBy={`h-grupo-${i}`}>
          <div className="grid gap-1">
            <h2 id={`h-grupo-${i}`} className="text-title">
              {g.name}
            </h2>
            <p className="text-muted-foreground">{g.description}</p>
          </div>
          <ul>
            {g.categories.map((c) => (
              <CategoryRow key={c.slug} category={c} />
            ))}
          </ul>
        </Section>
      ))}
    </>
  );
}
