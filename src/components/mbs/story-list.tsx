import Link from "next/link";

import { CATEGORIES, stories, type StoryType } from "@/lib/sample/content";

import { EmptyState, Pagination } from "./bits";
import { PageHeader, Wrap } from "./layout";
import { StoryListItem } from "./story";

const COPY: Record<StoryType, { title: string; lead: string; href: string }> = {
  noticia: {
    title: "Notícias",
    lead: "O que acontece com a Volvo no Brasil e no mundo, em textos curtos.",
    href: "/noticias",
  },
  materia: {
    title: "Matérias",
    lead: "Histórias, testes e análises, com calma.",
    href: "/materias",
  },
  guia: {
    title: "Guias",
    lead: "Manutenção e técnica, com a aplicabilidade e a data da última revisão.",
    href: "/guias",
  },
};

/** Archive list for one content type, with category filter and pagination. */
export function StoryListPage({ type }: { type: StoryType }) {
  const copy = COPY[type];
  const items = stories.filter((s) => s.type === type);
  return (
    <>
      <PageHeader title={copy.title} lead={copy.lead} />
      <Wrap className="grid gap-8 pb-16">
        <nav aria-label="Categorias" className="min-w-0">
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <li>
              <Link
                href={copy.href}
                aria-current="page"
                className="inline-flex h-11 items-center bg-foreground px-4 font-bold whitespace-nowrap text-background"
              >
                Todas
              </Link>
            </li>
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/categorias/${c.slug}`}
                  className="inline-flex h-11 items-center border border-foreground px-4 font-bold whitespace-nowrap hover:bg-granite"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {items.length ? (
          <ul>
            {items.map((s) => (
              <StoryListItem key={s.slug} story={s} />
            ))}
          </ul>
        ) : (
          <EmptyState title={`Nenhuma ${copy.title.toLowerCase().slice(0, -1)} por aqui ainda`}>
            Assim que houver conteúdo publicado, ele aparece nesta lista.
          </EmptyState>
        )}
        <Pagination
          page={1}
          pages={3}
          hrefFor={(n) => (n === 1 ? copy.href : `${copy.href}?pagina=${n}`)}
        />
      </Wrap>
    </>
  );
}
