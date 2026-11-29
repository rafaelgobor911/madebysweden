import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { canAccess } from "@/lib/admin/access";
import { requireStaff } from "@/lib/admin/auth";
import { STATUS_LABEL, statusCounts } from "@/lib/admin/posts";
import { formatDateTime } from "@/lib/content/format";
import { TYPE_LABEL, type PostType } from "@/lib/content/queries";
import { db } from "@/lib/db/client";
import { pendingCount } from "@/lib/forum/moderation";

import { createPostAction } from "./posts/actions";

export const metadata: Metadata = { title: "Início" };

export default function DashboardPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const staff = await requireStaff();
  const { erro } = await searchParams;
  const sql = db();
  const content = canAccess(staff.role, "content");
  const moderation = canAccess(staff.role, "moderation") ? await pendingCount(sql) : null;
  const [counts, upcoming, recent, lastJob]: [
    Record<string, number>,
    { id: string; title: string; type: PostType; scheduled_for: Date }[],
    { id: string; title: string; status: string; updated_at: Date }[],
    { status: string; finished_at: Date | null; stats: { published?: number } }[],
  ] = content
    ? await Promise.all([
        statusCounts(sql),
        sql<{ id: string; title: string; type: PostType; scheduled_for: Date }[]>`
          select id, title, type, scheduled_for from mbs.posts where status = 'scheduled' order by scheduled_for limit 5`,
        sql<{ id: string; title: string; status: string; updated_at: Date }[]>`
          select id, title, status, updated_at from mbs.posts where status in ('draft', 'in_review') order by updated_at desc limit 5`,
        sql<{ status: string; finished_at: Date | null; stats: { published?: number } }[]>`
          select status, finished_at, stats from mbs.job_runs where job = 'publish-scheduled' order by started_at desc limit 1`,
      ])
    : [{}, [], [], []];

  return (
    <>
      <AdminHeader title={`Olá, ${staff.name}`} lead="O que está acontecendo no portal.">
        {content && (
          <form action={createPostAction}>
            <input type="hidden" name="type" value="news" />
            <Button type="submit">Escrever uma notícia</Button>
          </form>
        )}
      </AdminHeader>
      {erro === "sem-permissao" && (
        <Callout tone="warning" title="Seu papel não dá acesso a essa área." className="mb-6" />
      )}
      {moderation && (
        <ul className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Moderação">
          {[
            [moderation.queue, moderation.queue === 1 ? "post aguardando" : "posts aguardando"],
            [
              moderation.reports,
              moderation.reports === 1 ? "denúncia aberta" : "denúncias abertas",
            ],
          ].map(([n, label]) => (
            <li key={String(label)}>
              <Link
                href="/admin/moderacao"
                className="grid gap-1 border-2 border-foreground p-4 hover:bg-granite"
              >
                <span className="text-[2rem] leading-none font-extrabold tabular-nums">{n}</span>
                <span className="text-meta text-muted-foreground">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {content && (
        <div className="grid gap-8">
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Posts por situação">
            {(["published", "scheduled", "in_review", "draft"] as const).map((s) => (
              <li key={s}>
                <Link
                  href={`/admin/posts?situacao=${s}`}
                  className="grid gap-1 border-2 border-foreground p-4 hover:bg-granite"
                >
                  <span className="text-[2rem] leading-none font-extrabold tabular-nums">
                    {counts[s] ?? 0}
                  </span>
                  <span className="text-meta text-muted-foreground">{STATUS_LABEL[s]}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="h-agendados" className="grid content-start gap-2">
              <h2 id="h-agendados" className="text-heading">
                Próximas publicações
              </h2>
              {upcoming.length === 0 ? (
                <p className="text-muted-foreground">Nada agendado.</p>
              ) : (
                <ul>
                  {upcoming.map((p) => (
                    <li key={p.id} className="border-t border-border py-3">
                      <Link href={`/admin/posts/${p.id}`} className="font-bold hover:text-primary">
                        {p.title}
                      </Link>
                      <p className="text-meta text-muted-foreground">
                        {TYPE_LABEL[p.type]} · {formatDateTime(p.scheduled_for)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-meta text-muted-foreground">
                {lastJob[0]?.finished_at
                  ? `Última verificação automática: ${formatDateTime(lastJob[0].finished_at)}.`
                  : "A verificação automática de agendados ainda não rodou neste ambiente; as páginas mostram o texto na hora certa mesmo assim."}
              </p>
            </section>
            <section aria-labelledby="h-rascunhos" className="grid content-start gap-2">
              <h2 id="h-rascunhos" className="text-heading">
                Rascunhos e revisões
              </h2>
              {recent.length === 0 ? (
                <p className="text-muted-foreground">Nenhum rascunho aberto.</p>
              ) : (
                <ul>
                  {recent.map((p) => (
                    <li key={p.id} className="border-t border-border py-3">
                      <Link href={`/admin/posts/${p.id}`} className="font-bold hover:text-primary">
                        {p.title}
                      </Link>
                      <p className="text-meta text-muted-foreground">
                        {STATUS_LABEL[p.status]} · {formatDateTime(p.updated_at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}
