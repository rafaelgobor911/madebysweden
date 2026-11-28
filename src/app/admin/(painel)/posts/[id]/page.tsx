import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { PostForm, type PostFormValues } from "@/components/admin/post-form";
import { Breadcrumbs, Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { requireStaff } from "@/lib/admin/auth";
import { listCatalog } from "@/lib/admin/catalog";
import { getAdminPost } from "@/lib/admin/posts";
import { toLocalInput } from "@/lib/admin/schedule";
import { formatDateTime } from "@/lib/content/format";
import type { Media } from "@/lib/content/queries";
import { db } from "@/lib/db/client";
import { mediaUrl } from "@/lib/media/url";

import { deleteDraftAction, restoreRevisionAction, savePostAction } from "../actions";

export const metadata: Metadata = { title: "Editar" };

const preview = (m: Media | null) => {
  if (!m) return null;
  const v = m.variants.find((x) => x.format === "webp" && x.w <= 960) ?? m.variants[0];
  return { media: m, preview: v ? mediaUrl(v.path) : null };
};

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
  const catalog = await listCatalog(sql);
  const mediaIds = [post.featuredMediaId, post.socialMediaId].filter(Boolean) as string[];
  const media = mediaIds.length
    ? await sql<
        Media[]
      >`select id, width, height, variants, alt, caption, credit, source_url as "sourceUrl" from mbs.media where id in ${sql(mediaIds)}`
    : [];
  const byId = (mid: string | null) => media.find((m) => m.id === mid) ?? null;

  const values: PostFormValues = {
    id: post.id,
    type: post.type,
    status: post.status,
    title: post.title,
    slug: post.slug,
    dek: post.dek ?? "",
    body: post.body,
    categoryId: post.categoryId ?? "",
    tagIds: post.tagIds,
    modelIds: post.modelIds,
    featured: preview(byId(post.featuredMediaId)),
    social: preview(byId(post.socialMediaId)),
    seoTitle: post.seoTitle ?? "",
    seoDescription: post.seoDescription ?? "",
    credit: post.credit ?? "",
    sourceName: post.sourceName ?? "",
    sourceUrl: post.sourceUrl ?? "",
    isPressRelease: post.isPressRelease,
    isFeatured: post.featured,
    appliesModels: post.appliesTo?.models ?? "",
    appliesYears: post.appliesTo?.years ?? "",
    appliesEngines: post.appliesTo?.engines ?? "",
    reviewedAt: post.reviewedAt ?? "",
    scheduledFor: post.scheduledFor ? toLocalInput(post.scheduledFor) : "",
    scheduledLabel: post.scheduledFor ? formatDateTime(post.scheduledFor) : null,
  };

  return (
    <>
      <Breadcrumbs
        items={[{ label: "Posts e páginas", href: "/admin/posts" }, { label: post.title }]}
      />
      <AdminHeader
        title={post.title === "Sem título" ? "Novo texto" : post.title}
        lead={post.author ? `Por ${post.author}` : undefined}
      />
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
