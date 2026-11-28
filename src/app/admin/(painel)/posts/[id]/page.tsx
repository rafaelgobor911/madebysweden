import type { Metadata } from "next";
import Link from "next/link";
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
import { releaseOfPost } from "@/lib/admin/releases";
import { formatDateTime } from "@/lib/content/format";
import { db } from "@/lib/db/client";

import { serverEnv } from "@/lib/env/server";

import {
  deleteDraftAction,
  restoreRevisionAction,
  savePostAction,
  suggestTaxonomyAction,
} from "../actions";

export const metadata: Metadata = { title: "Editar" };

export default function EditPostPage({ params, searchParams }: PageProps<"/admin/posts/[id]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Edit params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Edit({ params, searchParams }: PageProps<"/admin/posts/[id]">) {
  await requireStaff("content");
  const { id } = await params;
  const sp = await searchParams;
  const sql = db();
  const post = await getAdminPost(sql, id);
  if (!post) notFound();
  const [catalog, values, releaseId] = await Promise.all([
    listCatalog(sql),
    postFormValues(sql, post),
    releaseOfPost(sql, post.id),
  ]);

  return (
    <>
      <Breadcrumbs
        items={[{ label: "Posts e páginas", href: "/admin/posts" }, { label: post.title }]}
      />
      <AdminHeader
        title={post.title === "Sem título" ? "Novo texto" : post.title}
        lead={post.author ? `Por ${post.author}` : undefined}
      />
      {releaseId && (
        <Callout tone="info" title="Este texto veio de um press release." className="mb-6">
          <Link
            href={`/admin/releases/${releaseId}`}
            className="font-bold underline underline-offset-4"
          >
            Revisar com o original ao lado
          </Link>
        </Callout>
      )}
      {sp.restaurado && (
        <Callout
          tone="success"
          title={`Versão ${sp.restaurado} restaurada como a versão mais recente.`}
          className="mb-6"
        />
      )}
      {sp.erro === "excluir" && (
        <Callout
          tone="error"
          title="Só rascunhos que nunca foram publicados podem ser excluídos."
          className="mb-6"
        />
      )}
      <PostForm
        values={values}
        action={savePostAction.bind(null, post.id)}
        categories={catalog.categories}
        tags={catalog.tags}
        models={catalog.models}
        suggest={serverEnv().ANTHROPIC_API_KEY ? suggestTaxonomyAction : undefined}
      />

      <section
        aria-labelledby="h-versoes"
        className="mt-12 grid gap-3 border-t-2 border-foreground pt-6"
      >
        <h2 id="h-versoes" className="text-heading">
          Histórico de versões
        </h2>
        {post.revisions.length === 0 ? (
          <p className="text-muted-foreground">Ainda não há versões salvas.</p>
        ) : (
          <ul>
            {post.revisions.map((r, i) => (
              <li
                key={r.version}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3"
              >
                <p className="text-meta">
                  <strong>Versão {r.version}</strong> · {formatDateTime(r.createdAt)} ·{" "}
                  {r.editor ?? "—"} · “{r.title}”
                  {i === 0 && <span className="text-muted-foreground"> (atual)</span>}
                </p>
                {i > 0 && (
                  <form action={restoreRevisionAction}>
                    <input type="hidden" name="id" value={post.id} />
                    <input type="hidden" name="version" value={r.version} />
                    <Button type="submit" variant="outline" size="sm">
                      Restaurar esta versão
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {["draft", "in_review"].includes(post.status) && !post.publishedAt && (
        <form action={deleteDraftAction} className="mt-8">
          <input type="hidden" name="id" value={post.id} />
          <Button type="submit" variant="destructive" size="sm">
            Excluir rascunho
          </Button>
        </form>
      )}
      <p className="mt-8 text-meta text-muted-foreground">
        <Link href="/admin/posts" className="underline underline-offset-4">
          Voltar para a lista
        </Link>
      </p>
    </>
  );
}
