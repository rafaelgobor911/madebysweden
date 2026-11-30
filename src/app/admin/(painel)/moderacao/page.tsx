import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { ModerationTabs } from "@/components/admin/moderation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { formatDateTime } from "@/lib/content/format";
import { db } from "@/lib/db/client";
import {
  HELD_LABEL,
  moderationHistory,
  moderationQueue,
  openReports,
  REPORT_REASONS,
} from "@/lib/forum/moderation";

import { contentAction } from "./actions";

export const metadata: Metadata = { title: "Moderação" };

export default function ModerationPage({ searchParams }: PageProps<"/admin/moderacao">) {
  return (
    <>
      <AdminHeader
        title="Moderação"
        lead="Posts aguardando aprovação e denúncias da comunidade. Toda decisão fica registrada e o autor é avisado."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <Moderation searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const ACTION_LABEL: Record<string, string> = {
  "moderation.approve": "aprovou",
  "moderation.hide": "ocultou",
  "moderation.restore": "restaurou",
  "moderation.dismiss": "arquivou denúncias de",
  "moderation.auto_hold": "segurou por denúncias",
  "moderation.warning": "advertiu",
  "moderation.suspension": "suspendeu",
  "moderation.ban": "baniu",
  "moderation.revoke": "revogou sanção de",
  "moderation.term.add": "bloqueou o termo",
  "moderation.term.remove": "liberou o termo",
  "moderation.domain.add": "bloqueou o domínio",
  "moderation.domain.remove": "liberou o domínio",
  "moderation.settings": "mudou a configuração",
};

function ContentButtons({
  kind,
  id,
  pending,
  hidden,
  dismiss,
}: {
  kind: string;
  id: string;
  pending?: boolean;
  hidden?: boolean;
  dismiss?: boolean;
}) {
  const field = (name: string, value: string) => <input type="hidden" name={name} value={value} />;
  return (
    <div className="flex flex-wrap items-end gap-2">
      {pending && (
        <form action={contentAction}>
          {field("kind", kind)}
          {field("id", id)}
          {field("op", "approve")}
          {field("back", "/admin/moderacao")}
          <Button type="submit">Aprovar</Button>
        </form>
      )}
      {hidden ? (
        <form action={contentAction}>
          {field("kind", kind)}
          {field("id", id)}
          {field("op", "restore")}
          {field("back", "/admin/moderacao")}
          <Button type="submit" variant="outline">
            Restaurar
          </Button>
        </form>
      ) : (
        kind !== "profile" && (
          <form action={contentAction} className="flex flex-wrap items-end gap-2">
            {field("kind", kind)}
            {field("id", id)}
            {field("op", pending ? "reject" : "hide")}
            {field("back", "/admin/moderacao")}
            <div className="grid gap-1">
              <label htmlFor={`reason-${id}`} className="text-sm font-bold">
                Motivo (vai para o autor)
              </label>
              <Input
                id={`reason-${id}`}
                name="reason"
                defaultValue="Fora das regras do fórum"
                className="w-64 max-w-full"
              />
            </div>
            <Button type="submit" variant="destructive">
              {pending ? "Recusar" : kind === "listing" ? "Remover" : "Ocultar"}
            </Button>
          </form>
        )
      )}
      {dismiss && (
        <form action={contentAction}>
          {field("kind", kind)}
          {field("id", id)}
          {field("op", "dismiss")}
          {field("back", "/admin/moderacao")}
          <Button type="submit" variant="ghost">
            Arquivar denúncias
          </Button>
        </form>
      )}
    </div>
  );
}

async function Moderation({
  searchParams,
}: {
  searchParams: PageProps<"/admin/moderacao">["searchParams"];
}) {
  await requireStaff("moderation");
  const sp = await searchParams;
  const sql = db();
  const [queue, reports, history] = await Promise.all([
    moderationQueue(sql),
    openReports(sql),
    moderationHistory(sql, 15),
  ]);
  return (
    <>
      <ModerationTabs current="/admin/moderacao" ok={sp.ok} erro={sp.erro} />
      <div className="grid gap-12">
        <section aria-labelledby="h-fila" className="grid gap-4">
          <h2 id="h-fila" className="text-heading">
            Aguardando aprovação ({queue.length})
          </h2>
          {queue.length === 0 ? (
            <p className="text-muted-foreground">Nada na fila.</p>
          ) : (
            <ul className="grid gap-4">
              {queue.map((q) => (
                <li key={q.id} className="grid gap-3 border-2 border-border p-4">
                  <div className="grid gap-1">
                    <p className="text-meta text-muted-foreground">
                      {q.kind === "topic"
                        ? "Tópico"
                        : q.kind === "listing"
                          ? "Anúncio de peça"
                          : "Resposta"}{" "}
                      · {q.heldReason ? HELD_LABEL[q.heldReason] : "Aguardando"} ·{" "}
                      {formatDateTime(q.createdAt)}
                      {q.reports > 0 &&
                        ` · ${q.reports} ${q.reports === 1 ? "denúncia" : "denúncias"}`}
                    </p>
                    <p className="font-bold">
                      <Link href={q.path} className="hover:text-primary">
                        {q.title}
                      </Link>
                    </p>
                    <p className="text-meta">
                      por{" "}
                      {q.author ? (
                        <Link
                          href={`/admin/moderacao/membros/${q.author.handle}`}
                          className="font-bold underline underline-offset-4"
                        >
                          {q.author.handle}
                        </Link>
                      ) : (
                        "usuário removido"
                      )}
                    </p>
                    <p className="max-w-[48rem] whitespace-pre-line text-muted-foreground">
                      {q.excerpt}
                    </p>
                  </div>
                  <ContentButtons kind={q.kind} id={q.id} pending />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="h-denuncias" className="grid gap-4">
          <h2 id="h-denuncias" className="text-heading">
            Denúncias abertas ({reports.length})
          </h2>
          {reports.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma denúncia aberta.</p>
          ) : (
            <ul className="grid gap-4">
              {reports.map((r) => (
                <li key={`${r.kind}-${r.id}`} className="grid gap-3 border-2 border-border p-4">
                  <div className="grid gap-1">
                    <p className="text-meta text-muted-foreground">
                      {r.count} {r.count === 1 ? "denúncia" : "denúncias"} desde{" "}
                      {formatDateTime(r.firstAt)} ·{" "}
                      {r.reasons.map((x) => REPORT_REASONS[x]).join(", ")}
                      {r.status === "pending" && " · fora do ar até a decisão"}
                      {r.status === "hidden" && " · já oculto"}
                    </p>
                    <p className="font-bold">
                      <Link href={r.path} className="hover:text-primary">
                        {r.label}
                      </Link>
                    </p>
                    {r.author && (
                      <p className="text-meta">
                        de{" "}
                        <Link
                          href={`/admin/moderacao/membros/${r.author.handle}`}
                          className="font-bold underline underline-offset-4"
                        >
                          {r.author.handle}
                        </Link>
                      </p>
                    )}
                    <p className="max-w-[48rem] whitespace-pre-line text-muted-foreground">
                      {r.excerpt}
                    </p>
                    {r.details.length > 0 && (
                      <ul className="grid gap-1 text-meta">
                        {r.details.map((d, i) => (
                          <li key={i}>“{d}”</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <ContentButtons
                    kind={r.kind}
                    id={r.id}
                    pending={r.status === "pending"}
                    hidden={r.status === "hidden"}
                    dismiss
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="h-historico" className="grid gap-3">
          <h2 id="h-historico" className="text-heading">
            Decisões recentes
          </h2>
          {history.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma decisão ainda.</p>
          ) : (
            <ul className="grid gap-1 text-meta">
              {history.map((h, i) => (
                <li key={i} className="border-t border-border py-2">
                  <span className="text-muted-foreground">{formatDateTime(h.created_at)}</span> ·{" "}
                  {h.actor.replace(/^(staff|member|system):/, "")}{" "}
                  {ACTION_LABEL[h.action] ?? h.action}{" "}
                  {h.entity === "member" ? "um membro" : h.entity_id}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
