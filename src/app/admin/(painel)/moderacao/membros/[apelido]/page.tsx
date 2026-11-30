import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { ModerationTabs } from "@/components/admin/moderation";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { formatDate, formatDateTime } from "@/lib/content/format";
import { db } from "@/lib/db/client";
import { levelFor } from "@/lib/forum/levels";
import { memberRecord, REPORT_REASONS, SANCTION_LABEL } from "@/lib/forum/moderation";

import { revokeAction, sanctionAction } from "../../actions";

export const metadata: Metadata = { title: "Membro | Moderação" };

export default function MemberPage(props: PageProps<"/admin/moderacao/membros/[apelido]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Member {...props} />
    </Suspense>
  );
}

async function Member({ params, searchParams }: PageProps<"/admin/moderacao/membros/[apelido]">) {
  await requireStaff("moderation");
  const { apelido } = await params;
  const sp = await searchParams;
  const m = await memberRecord(db(), decodeURIComponent(apelido));
  if (!m) notFound();
  const here = `/admin/moderacao/membros/${m.handle}`;
  const staffAccount = m.role !== "user";
  return (
    <>
      <AdminHeader title={m.handle} lead={`${m.name} · membro desde ${formatDate(m.createdAt)}`}>
        <Link href={`/u/${m.handle}`} className="inline-flex min-h-11 items-center underline">
          Ver perfil público
        </Link>
      </AdminHeader>
      <ModerationTabs current="/admin/moderacao/membros" ok={sp.ok} erro={sp.erro} />
      <div className="grid gap-10">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Nível", `${levelFor(m.reputation).name} (${m.reputation} pts)`],
            ["Tópicos", m.topics],
            ["Respostas", m.replies],
            ["Aguardando", m.pending],
            ["Ocultos", m.hidden],
            ["Papel", m.role],
          ].map(([k, v]) => (
            <div key={String(k)} className="grid gap-0.5 border-t-2 border-foreground pt-2">
              <dt className="text-meta text-muted-foreground">{k}</dt>
              <dd className="font-bold">{v}</dd>
            </div>
          ))}
        </dl>

        <section aria-labelledby="h-sancoes" className="grid gap-3">
          <h2 id="h-sancoes" className="text-heading">
            Sanções
          </h2>
          {m.sanctions.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma sanção.</p>
          ) : (
            <ul>
              {m.sanctions.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border py-3"
                >
                  <span className="font-bold">{SANCTION_LABEL[s.kind]}</span>
                  <span className="text-meta text-muted-foreground">
                    {formatDateTime(s.createdAt)}
                    {s.by && ` · por ${s.by}`}
                    {s.endsAt && ` · até ${formatDateTime(s.endsAt)}`}
                    {s.revokedAt && ` · revogada em ${formatDateTime(s.revokedAt)}`}
                  </span>
                  <span className="basis-full">{s.reason}</span>
                  {!s.revokedAt && s.kind !== "warning" && (
                    <form action={revokeAction}>
                      <input type="hidden" name="sanctionId" value={s.id} />
                      <input type="hidden" name="back" value={here} />
                      <Button type="submit" variant="outline">
                        Revogar
                      </Button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {staffAccount ? (
          <p className="text-muted-foreground">
            Contas da equipe não recebem sanções. Tire o papel em Pessoas e papéis antes.
          </p>
        ) : (
          <form
            action={sanctionAction}
            aria-labelledby="h-nova-sancao"
            className="grid max-w-[40rem] gap-4 border-2 border-foreground p-4"
          >
            <h2 id="h-nova-sancao" className="text-heading">
              Aplicar sanção
            </h2>
            <input type="hidden" name="profileId" value={m.id} />
            <input type="hidden" name="back" value={here} />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1">
                <label htmlFor="kind" className="text-sm font-bold">
                  Sanção
                </label>
                <NativeSelect id="kind" name="kind" defaultValue="warning">
                  <option value="warning">Advertência</option>
                  <option value="suspension">Suspensão</option>
                  <option value="ban">Banimento</option>
                </NativeSelect>
              </div>
              <div className="grid gap-1">
                <label htmlFor="days" className="text-sm font-bold">
                  Dias de suspensão
                </label>
                <Input id="days" name="days" inputMode="numeric" defaultValue="7" />
              </div>
            </div>
            <div className="grid gap-1">
              <label htmlFor="reason" className="text-sm font-bold">
                Motivo (vai para o membro)
              </label>
              <Textarea
                id="reason"
                name="reason"
                required
                minLength={3}
                maxLength={1000}
                className="min-h-24"
              />
            </div>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" name="hideAll" className="size-5 accent-primary" />
              Ocultar todos os posts do membro (contas de spam)
            </label>
            <Button type="submit" variant="destructive" className="justify-self-start">
              Aplicar
            </Button>
          </form>
        )}

        <section aria-labelledby="h-denuncias-membro" className="grid gap-3">
          <h2 id="h-denuncias-membro" className="text-heading">
            Denúncias sobre o membro
          </h2>
          {m.reports.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma denúncia.</p>
          ) : (
            <ul className="text-meta">
              {m.reports.map((r, i) => (
                <li key={i} className="border-t border-border py-2">
                  {formatDateTime(r.createdAt)} · {REPORT_REASONS[r.reason]} · {r.label} ·{" "}
                  {r.status === "open"
                    ? "aberta"
                    : r.status === "resolved"
                      ? "resolvida"
                      : "arquivada"}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
