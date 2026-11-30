import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ReportForm } from "@/components/forum/report-form";
import { Breadcrumbs } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { db } from "@/lib/db/client";
import { excerpt } from "@/lib/forum/body";
import { REPORT_REASONS } from "@/lib/forum/moderation";
import { safeNext } from "@/lib/members/rules";
import { requireMember } from "@/lib/members/session";

export const metadata: Metadata = { title: "Denunciar | Fórum", robots: { index: false } };

export default function ReportPage(props: PageProps<"/forum/denunciar">) {
  return (
    <>
      <PageHeader
        title="Denunciar"
        lead="Conte o que está fora das regras. A equipe olha cada denúncia e quem foi denunciado não sabe quem denunciou."
      >
        <Breadcrumbs items={[{ label: "Fórum", href: "/forum" }, { label: "Denunciar" }]} />
      </PageHeader>
      <Wrap className="max-w-[44rem] pb-16">
        <Suspense fallback={<div className="min-h-96" />}>
          <Report {...props} />
        </Suspense>
      </Wrap>
    </>
  );
}

async function Report({ searchParams }: PageProps<"/forum/denunciar">) {
  const sp = await searchParams;
  const kind = typeof sp.tipo === "string" ? sp.tipo : "";
  const id = typeof sp.id === "string" ? sp.id : "";
  const back = safeNext(sp.volta, "/forum");
  await requireMember(`/forum/denunciar?tipo=${kind}&id=${id}&volta=${encodeURIComponent(back)}`);
  if (!["topic", "post", "profile", "listing"].includes(kind) || !/^[0-9a-f-]{36}$/.test(id))
    notFound();
  const sql = db();
  let label: string | null = null;
  let text = "";
  if (kind === "listing") {
    const [l] = await sql<{ title: string; description: string }[]>`
      select title, description from mbs.part_listings where id = ${id} and status = 'active'`;
    if (l) [label, text] = [`Anúncio: ${l.title}`, l.description];
  } else if (kind === "profile") {
    const [p] = await sql<{ handle: string; bio: string | null }[]>`
      select handle, bio from mbs.profiles where id = ${id}`;
    if (p) [label, text] = [`Perfil de ${p.handle}`, p.bio ?? ""];
  } else {
    const [c] =
      kind === "topic"
        ? await sql<{ title: string; slug: string; number: number; text: string }[]>`
            select title, slug, number, body_text as text from mbs.forum_topics
            where id = ${id} and status in ('open', 'closed')`
        : await sql<{ title: string; slug: string; number: number; text: string }[]>`
            select t.title, t.slug, t.number, p.body_text as text from mbs.forum_posts p
            join mbs.forum_topics t on t.id = p.topic_id
            where p.id = ${id} and p.status = 'visible' and t.status in ('open', 'closed')`;
    if (c) {
      label = kind === "topic" ? `Tópico: ${c.title}` : `Resposta em: ${c.title}`;
      text = c.text;
    }
  }
  if (!label) notFound();
  return (
    <ReportForm
      kind={kind}
      id={id}
      back={back}
      label={label}
      excerpt={excerpt(text, 280)}
      reasons={Object.entries(REPORT_REASONS).map(([value, name]) => ({ value, name }))}
    />
  );
}
