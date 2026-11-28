import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { PostForm } from "@/components/admin/post-form";
import { Breadcrumbs, Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/lib/admin/auth";
import { listCatalog } from "@/lib/admin/catalog";
import { postFormValues } from "@/lib/admin/post-values";
import { getAdminPost } from "@/lib/admin/posts";
import { getRelease, RELEASE_STATUS_LABEL } from "@/lib/admin/releases";
import { formatDateTime, formatUsd } from "@/lib/content/format";
import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";

import { savePostAction, suggestTaxonomyAction } from "../../posts/actions";
import { discardReleaseAction, requeueReleaseAction, translateNowAction } from "../actions";

export const metadata: Metadata = { title: "Revisar press release" };

// "Traduzir agora" runs the translation inside the request.
export const maxDuration = 300;

const OK: Record<string, string> = {
  traduzido: "Tradução concluída. Confira o rascunho ao lado.",
  descartado: "Release descartado. O rascunho que nunca foi publicado foi apagado.",
  fila: "Release de volta na fila: a próxima rodada (a cada 15 minutos) traduz.",
};
const ERRORS: Record<string, string> = {
  "sem-chave": "A chave da Anthropic não está configurada neste ambiente.",
  ocupado: "Outra tradução está em andamento. Tente de novo em um minuto.",
};

export default function ReviewReleasePage(props: PageProps<"/admin/releases/[id]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Review {...props} />
    </Suspense>
  );
}

function ActionButton({
  action,
  id,
  children,
  variant = "outline",
}: {
  action: (form: FormData) => Promise<void>;
  id: string;
  children: React.ReactNode;
  variant?: "outline" | "destructive" | "default";
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant={variant} size="sm">
        {children}
      </Button>
    </form>
  );
}

async function Review({ params, searchParams }: PageProps<"/admin/releases/[id]">) {
  await requireStaff("content");
  const sql = db();
  const release = await getRelease(sql, (await params).id);
  if (!release) notFound();
  const sp = await searchParams;
  const ok = typeof sp.ok === "string" ? OK[sp.ok] : undefined;
  const error = typeof sp.erro === "string" ? ERRORS[sp.erro] : undefined;

  const post = release.postId ? await getAdminPost(sql, release.postId) : null;
  const [catalog, values] = post
    ? await Promise.all([listCatalog(sql), postFormValues(sql, post)])
    : [null, null];
  const aiReady = Boolean(serverEnv().ANTHROPIC_API_KEY);
  const canTranslate = ["pending", "error", "discarded"].includes(release.status);
  const canDiscard =
    release.status !== "discarded" && !(post && (post.publishedAt || post.status !== "draft"));
  const notes = release.translation?.notes?.trim();

  return (
    <>
      <Breadcrumbs
        items={[{ label: "Press releases", href: "/admin/releases" }, { label: release.title }]}
      />
      <AdminHeader
        title={release.title}
        lead={`${release.sourceName ?? "Fonte removida"} · recebido em ${formatDateTime(release.createdAt)} · ${RELEASE_STATUS_LABEL[release.status] ?? release.status}`}
      >
        {release.originalUrl && (
          <a
            href={release.originalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1 border-2 border-foreground px-3 text-sm font-bold hover:bg-granite"
          >
            Release original <ExternalLink className="size-4" aria-hidden />
            <span className="sr-only">(abre em outra aba)</span>
          </a>
        )}
        {canTranslate && aiReady && (
          <ActionButton action={translateNowAction} id={release.id} variant="default">
            Traduzir agora
          </ActionButton>
        )}
        {release.status === "discarded" && (
          <ActionButton action={requeueReleaseAction} id={release.id}>
            Trazer de volta para a fila
          </ActionButton>
        )}
        {canDiscard && (
          <ActionButton action={discardReleaseAction} id={release.id} variant="destructive">
            Descartar release
          </ActionButton>
        )}
      </AdminHeader>

      <div className="mb-6 grid gap-3">
        {ok && <Callout tone="success" title={ok} />}
        {error && <Callout tone="error" title={error} />}
        {release.status === "error" && release.error && (
          <Callout tone="error" title={`A última tentativa falhou (${release.attempts}ª).`}>
            <p className="break-words">{release.error}</p>
          </Callout>
        )}
        {release.status === "pending" && (
          <Callout tone="info" title="Aguardando tradução.">
            A próxima rodada, a cada 15 minutos, traduz este release
            {aiReady ? ", ou use “Traduzir agora”." : "."}
          </Callout>
        )}
        {post && post.status === "published" && (
          <Callout tone="success" title="Este release já foi publicado.">
            Mudanças salvas aqui vão direto para o site.
          </Callout>
        )}
        {notes && (
          <Callout tone="warning" title="Observações da tradução">
            <p className="whitespace-pre-line">{notes}</p>
          </Callout>
        )}
        {release.model && (
          <p className="text-meta text-muted-foreground">
            Traduzido por {release.model}
            {release.translatedAt ? ` em ${formatDateTime(release.translatedAt)}` : ""}
            {release.usage
              ? ` · ${release.usage.inputTokens + release.usage.cacheReadTokens + release.usage.cacheWriteTokens} tokens de entrada, ${release.usage.outputTokens} de saída`
              : ""}
            {release.costUsd != null ? ` · custo estimado de ${formatUsd(release.costUsd)}` : ""}
          </p>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
        <section
          aria-labelledby="h-original"
          tabIndex={0}
          className="grid gap-4 border-2 border-foreground p-4 lg:sticky lg:top-4 lg:max-h-[calc(100svh-2rem)] lg:overflow-y-auto"
        >
          <div className="grid gap-1">
            <h2 id="h-original" className="text-heading">
              Original em inglês
            </h2>
            {release.releasedAt && (
              <p className="text-meta text-muted-foreground">
                Enviado em {formatDateTime(release.releasedAt)}
              </p>
            )}
          </div>
          <div lang="en" className="prose-mbs max-w-none">
            <h3>{release.title}</h3>
            {release.blocks.map((block, i) =>
              block.kind === "heading" ? (
                <h4 key={i}>{block.text}</h4>
              ) : (
                <p key={i}>{block.text}</p>
              ),
            )}
          </div>
          {release.images.length > 0 && (
            <div className="grid gap-2 border-t border-border pt-3">
              <h3 className="font-bold">Imagens do release</h3>
              <ol className="grid list-decimal gap-1 pl-5 text-meta">
                {release.images.map((img) => (
                  <li key={img.url}>
                    <a
                      href={img.url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-4"
                      lang="en"
                    >
                      {img.caption || "Imagem sem legenda"}
                    </a>
                  </li>
                ))}
              </ol>
              <p className="text-meta text-muted-foreground">
                As fotos importadas já estão no rascunho, com o crédito da fonte.
              </p>
            </div>
          )}
        </section>

        <section aria-label="Rascunho em português" className="min-w-0">
          {post && values && catalog ? (
            <PostForm
              values={values}
              action={savePostAction.bind(null, post.id)}
              categories={catalog.categories}
              tags={catalog.tags}
              models={catalog.models}
              layout="stacked"
              suggest={aiReady ? suggestTaxonomyAction : undefined}
            />
          ) : (
            <div className="grid gap-2 border-2 border-dashed border-border p-6 text-muted-foreground">
              <p className="font-bold text-foreground">Ainda não há rascunho.</p>
              <p>
                {release.status === "discarded"
                  ? "Este release foi descartado. Traga de volta para a fila se quiser traduzi-lo."
                  : "O rascunho em português aparece aqui depois da tradução."}
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
