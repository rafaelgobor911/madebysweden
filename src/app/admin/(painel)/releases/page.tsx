import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminTable, td, th } from "@/components/admin/bits";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { canAccess } from "@/lib/admin/access";
import { requireStaff } from "@/lib/admin/auth";
import { STATUS_LABEL } from "@/lib/admin/posts";
import {
  INBOUND_STATUS_LABEL,
  listReleases,
  recentInbound,
  releaseLabel,
  recentRuns,
  releaseCostSummary,
} from "@/lib/admin/releases";
import { formatDateTime, formatUsd } from "@/lib/content/format";
import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";

import { checkMailboxNowAction } from "./actions";

export const metadata: Metadata = { title: "Press releases" };

// "Verificar a caixa agora" reads and translates inside the request.
export const maxDuration = 300;

const JOB_LABEL: Record<string, string> = {
  "read-releases": "Leitura da caixa",
  "translate-releases": "Tradução",
};

const RUN_LABEL: Record<string, string> = {
  ok: "Concluída",
  error: "Erro",
  skipped: "Pulada (outra em andamento)",
  running: "Rodando",
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** One line out of a run's numbers, in Portuguese. */
function runSummary(job: string, stats: Record<string, unknown>): string {
  if (typeof stats.skipped === "string") return `Não rodou: ${stats.skipped}`;
  const n = (k: string) => Number(stats[k] ?? 0);
  const errors = n("errors") ? ` · ${count(n("errors"), "com erro", "com erro")}` : "";
  if (job === "read-releases") {
    return (
      [
        count(n("listed"), "e-mail na caixa", "e-mails na caixa"),
        count(n("releases"), "release novo", "releases novos"),
        count(n("ignored"), "ignorado", "ignorados"),
        count(n("duplicates"), "repetido", "repetidos"),
      ].join(" · ") + errors
    );
  }
  if ("wouldTranslate" in stats) {
    return `Ensaio: ${count(n("wouldTranslate"), "seria traduzido", "seriam traduzidos")}`;
  }
  const cost = n("costUsd") ? ` · ${formatUsd(n("costUsd"))}` : "";
  return `${count(n("translated"), "traduzido", "traduzidos")}${errors}${cost}${stats.notifyError ? " · aviso por e-mail falhou" : ""}`;
}

export default function ReleasesPage(props: PageProps<"/admin/releases">) {
  return (
    <>
      <AdminHeader
        title="Press releases"
        lead="Os e-mails da Volvo Cars viram rascunhos traduzidos. Nada é publicado sem revisão."
      >
        <Link
          href="/admin/releases/glossario"
          className="inline-flex h-11 items-center border-2 border-foreground px-4 font-bold hover:bg-granite"
        >
          Glossário
        </Link>
      </AdminHeader>
      <Suspense fallback={<div className="min-h-svh" />}>
        <Content {...props} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: PageProps<"/admin/releases">) {
  const staff = await requireStaff("content");
  const sp = await searchParams;
  const sql = db();
  const env = serverEnv();
  const [releases, runs, inbound, cost] = await Promise.all([
    listReleases(sql),
    recentRuns(sql),
    recentInbound(sql),
    releaseCostSummary(sql),
  ]);
  const mailbox = Boolean(env.RELEASES_MAIL_USER && env.RELEASES_MAIL_PASSWORD);
  const ai = Boolean(env.ANTHROPIC_API_KEY);

  const flash =
    sp.ok === "verificado"
      ? `Caixa verificada: ${Number(sp.novos ?? 0)} release(s) novo(s), ${Number(sp.traduzidos ?? 0)} traduzido(s).`
      : null;
  const failure =
    sp.erro === "leitura"
      ? "Não foi possível ler a caixa. Veja o erro em “Últimas execuções”."
      : sp.erro === "sem-caixa"
        ? "A caixa de releases não está configurada neste ambiente."
        : null;

  return (
    <div className="grid gap-10">
      {flash && <Callout tone="success" title={flash} />}
      {failure && <Callout tone="error" title={failure} />}
      {mailbox && (
        <form action={checkMailboxNowAction} className="grid justify-items-start gap-2">
          <Button type="submit">Verificar a caixa agora</Button>
          <p className="text-meta text-muted-foreground">
            Lê os e-mails novos e traduz até dois releases. Pode levar um ou dois minutos.
          </p>
        </form>
      )}
      {(!mailbox || !ai) && (
        <Callout tone="warning" title="O pipeline ainda não está completo neste ambiente">
          <ul className="list-disc pl-5">
            {!mailbox && (
              <li>
                Caixa de releases não configurada (RELEASES_MAIL_USER e RELEASES_MAIL_PASSWORD):
                nada é lido.
              </li>
            )}
            {!ai && (
              <li>
                Chave da Anthropic não configurada (ANTHROPIC_API_KEY): os releases ficam aguardando
                tradução.
              </li>
            )}
          </ul>
        </Callout>
      )}

      <section aria-labelledby="h-lista" className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="h-lista" className="text-heading">
            Releases recebidos
          </h2>
          <p className="text-meta text-muted-foreground">
            Últimos 30 dias: {cost.translated30Days} traduzido
            {cost.translated30Days === 1 ? "" : "s"}, custo estimado de{" "}
            {formatUsd(cost.last30DaysUsd)}.
          </p>
        </div>
        {releases.length === 0 ? (
          <p className="text-muted-foreground">
            Nenhum release ainda. Eles aparecem aqui até 15 minutos depois de chegar à caixa.
          </p>
        ) : (
          <AdminTable label="Releases recebidos">
            <thead>
              <tr>
                <th className={th}>Release</th>
                <th className={th}>Situação</th>
                <th className={th}>Rascunho</th>
                <th className={th}>Custo</th>
              </tr>
            </thead>
            <tbody>
              {releases.map((r) => (
                <tr key={r.id}>
                  <td className={td}>
                    <Link href={`/admin/releases/${r.id}`} className="font-bold hover:text-primary">
                      {r.title}
                    </Link>
                    <span className="mt-0.5 block text-[0.8125rem] text-muted-foreground">
                      {r.sourceName ?? "Fonte removida"} · recebido em {formatDateTime(r.createdAt)}
                    </span>
                  </td>
                  <td className={td}>
                    {releaseLabel(r)}
                    {r.status === "error" && (
                      <span className="block text-[0.8125rem] text-destructive">
                        {r.attempts} tentativa{r.attempts === 1 ? "" : "s"}
                      </span>
                    )}
                  </td>
                  <td className={td}>
                    {r.postId ? (
                      <>
                        <Link href={`/admin/posts/${r.postId}`} className="hover:text-primary">
                          {r.postTitle}
                        </Link>
                        <span className="block text-[0.8125rem] text-muted-foreground">
                          {STATUS_LABEL[r.postStatus ?? ""] ?? r.postStatus}
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>
                    {r.costUsd != null ? formatUsd(r.costUsd) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
        )}
      </section>

      <section aria-labelledby="h-execucoes" className="grid gap-3">
        <h2 id="h-execucoes" className="text-heading">
          Últimas execuções
        </h2>
        <p className="text-meta text-muted-foreground">
          A caixa é lida e os releases são traduzidos a cada 15 minutos.
        </p>
        {runs.length === 0 ? (
          <p className="text-muted-foreground">As tarefas ainda não rodaram neste ambiente.</p>
        ) : (
          <AdminTable label="Últimas execuções">
            <thead>
              <tr>
                <th className={th}>Quando</th>
                <th className={th}>Tarefa</th>
                <th className={th}>Resultado</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>
                    {formatDateTime(run.startedAt)}
                  </td>
                  <td className={td}>
                    {JOB_LABEL[run.job] ?? run.job}
                    {run.dryRun ? " (ensaio)" : ""}
                  </td>
                  <td className={td}>
                    <span className={run.status === "error" ? "font-bold text-destructive" : ""}>
                      {RUN_LABEL[run.status] ?? run.status}
                    </span>
                    {run.status === "ok" && (
                      <span className="block text-[0.8125rem] text-muted-foreground">
                        {runSummary(run.job, run.stats)}
                      </span>
                    )}
                    {run.error && (
                      <span className="block text-[0.8125rem] break-words text-destructive">
                        {run.error}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
        )}
      </section>

      <section aria-labelledby="h-emails" className="grid gap-3">
        <h2 id="h-emails" className="text-heading">
          E-mails recebidos
        </h2>
        <p className="text-meta text-muted-foreground">
          Só os remetentes cadastrados em{" "}
          {canAccess(staff.role, "settings") ? (
            <Link href="/admin/releases/fontes" className="underline underline-offset-4">
              Fontes
            </Link>
          ) : (
            "Fontes"
          )}{" "}
          viram release. O conteúdo dos e-mails não é guardado.
        </p>
        {inbound.length === 0 ? (
          <p className="text-muted-foreground">Nenhum e-mail lido ainda.</p>
        ) : (
          <AdminTable label="E-mails recebidos">
            <thead>
              <tr>
                <th className={th}>Lido em</th>
                <th className={th}>E-mail</th>
                <th className={th}>Resultado</th>
              </tr>
            </thead>
            <tbody>
              {inbound.map((e) => (
                <tr key={e.id}>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>
                    {formatDateTime(e.createdAt)}
                  </td>
                  <td className={td}>
                    {e.subject || "(sem assunto)"}
                    <span className="block text-[0.8125rem] text-muted-foreground">
                      {e.fromAddress}
                    </span>
                  </td>
                  <td className={td}>
                    {INBOUND_STATUS_LABEL[e.status] ?? e.status}
                    {e.error && (
                      <span className="block text-[0.8125rem] text-destructive">{e.error}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </AdminTable>
        )}
      </section>
    </div>
  );
}
