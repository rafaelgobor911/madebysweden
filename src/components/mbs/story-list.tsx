import Link from "next/link";
import { Suspense } from "react";

import { listCategories, listPosts, type ListFilter } from "@/lib/content/queries";

import { EmptyState, Pagination } from "./bits";
import { StoryListItem } from "./story";

export const parsePage = (value: string | string[] | undefined) => {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n > 0 && n < 10_000 ? n : 1;
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Category chips (cached data, part of the static shell). */
export async function CategoryNav({ current, allHref }: { current?: string; allHref: string }) {
  const categories = await listCategories();
  const chip = "inline-flex h-11 items-center px-4 font-bold whitespace-nowrap";
  return (
    <nav aria-label="Categorias" className="min-w-0">
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <li>
          <Link
            href={allHref}
            aria-current={!current ? "page" : undefined}
            className={`${chip} ${!current ? "bg-foreground text-background" : "border border-foreground hover:bg-granite"}`}
          >
            Todas
          </Link>
        </li>
        {categories.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/categorias/${c.slug}`}
              aria-current={current === c.slug ? "page" : undefined}
              className={`${chip} ${current === c.slug ? "bg-foreground text-background" : "border border-foreground hover:bg-granite"}`}
            >
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ListSkeleton() {
  return (
    <ul aria-hidden className="min-h-svh">
      {Array.from({ length: 4 }, (_, i) => (
        <li
          key={i}
          className="grid grid-cols-[6.5rem_1fr] gap-4 border-t border-border py-5 sm:grid-cols-[12rem_1fr]"
        >
          <div className="aspect-[4/3] bg-granite" />
          <div className="grid content-start gap-2">
            <div className="h-3 w-24 bg-granite" />
            <div className="h-5 w-3/4 bg-granite" />
          </div>
        </li>
      ))}
    </ul>
  );
}

async function Results({
  filter,
  searchParams,
  basePath,
  emptyTitle,
}: {
  filter: ListFilter;
  searchParams: SearchParams;
  basePath: string;
  emptyTitle: string;
}) {
  const page = parsePage((await searchParams).pagina);
  const { items, pages } = await listPosts({ ...filter, page });
  if (!items.length) {
    return (
      <EmptyState title={emptyTitle}>
        Assim que houver conteúdo publicado, ele aparece aqui.
      </EmptyState>
    );
  }
  return (
    <>
      <ul>
        {items.map((p) => (
          <StoryListItem key={p.id} post={p} />
        ))}
      </ul>
      {pages > 1 && (
        <Pagination
          page={Math.min(page, pages)}
          pages={pages}
          hrefFor={(n) => (n === 1 ? basePath : `${basePath}?pagina=${n}`)}
        />
      )}
    </>
  );
}

/** Paginated list of posts (the page number is runtime data, streamed in Suspense). */
export function PostList(props: {
  filter: ListFilter;
  searchParams: SearchParams;
  basePath: string;
  emptyTitle: string;
}) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Results {...props} />
    </Suspense>
  );
}
