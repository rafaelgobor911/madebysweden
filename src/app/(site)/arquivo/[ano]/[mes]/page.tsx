import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { PostList } from "@/components/mbs/story-list";
import { MONTHS } from "@/lib/content/format";
import { alternatesFor } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return [{ ano: "2026", mes: "11" }];
}

function parse(ano: string, mes: string) {
  const year = Number(ano);
  const month = Number(mes);
  if (!/^\d{4}$/.test(ano) || !/^\d{2}$/.test(mes) || month < 1 || month > 12 || year < 2000)
    return null;
  return { year, month };
}

export async function generateMetadata({
  params,
}: PageProps<"/arquivo/[ano]/[mes]">): Promise<Metadata> {
  const { ano, mes } = await params;
  const p = parse(ano, mes);
  return p
    ? {
        title: `Arquivo de ${MONTHS[p.month - 1]} de ${p.year}`,
        alternates: alternatesFor(`/arquivo/${p.year}/${String(p.month).padStart(2, "0")}`),
      }
    : {};
}

export default async function ArchiveMonthPage({
  params,
  searchParams,
}: PageProps<"/arquivo/[ano]/[mes]">) {
  const { ano, mes } = await params;
  const p = parse(ano, mes);
  if (!p) notFound();
  const label = `${MONTHS[p.month - 1]} de ${p.year}`;
  return (
    <>
      <PageHeader title={label.charAt(0).toUpperCase() + label.slice(1)}>
        <Breadcrumbs
          items={[
            { label: "Início", href: "/" },
            { label: "Arquivo", href: "/arquivo" },
            { label },
          ]}
        />
      </PageHeader>
      <Wrap className="grid gap-8 pb-16">
        <PostList
          filter={{ year: p.year, month: p.month }}
          searchParams={searchParams}
          basePath={`/arquivo/${ano}/${mes}`}
          emptyTitle="Nada publicado neste mês"
        />
      </Wrap>
    </>
  );
}
