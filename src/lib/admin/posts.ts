import type postgres from "postgres";

import { bodyToText, type BodyDoc } from "@/lib/content/body";
import { pathFor, type PostType } from "@/lib/content/queries";
import { ensureArticleTopic } from "@/lib/forum/articles";

import { nextStatus, type PostInput } from "./post-form";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

export const STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho",
  in_review: "Em revisão",
  scheduled: "Agendado",
  published: "Publicado",
  archived: "Arquivado",
};

export interface AdminPostRow {
  id: string;
  type: PostType;
  status: string;
  title: string;
  slug: string;
  author: string | null;
  updatedAt: Date;
  publishedAt: Date | null;
  scheduledFor: Date | null;
}

export async function listAdminPosts(
  sql: Sql,
  filter: { type?: string; status?: string; q?: string } = {},
): Promise<AdminPostRow[]> {
  const conditions = [sql`true`];
  if (filter.type) conditions.push(sql`p.type = ${filter.type}`);
  if (filter.status) conditions.push(sql`p.status = ${filter.status}`);
  if (filter.q)
    conditions.push(
      sql`mbs.normalize_text(p.title) like '%' || mbs.normalize_text(${filter.q}) || '%'`,
    );
  const where = conditions.reduce((acc, c) => sql`${acc} and ${c}`);
  return sql<AdminPostRow[]>`
    select p.id, p.type, p.status, p.title, p.slug, a.display_name as author,
      p.updated_at as "updatedAt", p.published_at as "publishedAt", p.scheduled_for as "scheduledFor"
    from mbs.posts p left join mbs.profiles a on a.id = p.author_id
    where ${where}
    order by p.updated_at desc
    limit 200`;
}

export async function statusCounts(sql: Sql) {
  const rows = await sql<{ status: string; count: string }[]>`
    select status, count(*)::text as count from mbs.posts where type <> 'page' group by status`;
  return Object.fromEntries(rows.map((r) => [r.status, Number(r.count)])) as Record<string, number>;
}

export interface AdminPost {
  id: string;
  type: PostType;
  status: string;
  slug: string;
  title: string;
  dek: string | null;
  body: BodyDoc;
  categoryId: string | null;
  tagIds: string[];
  modelIds: string[];
  featuredMediaId: string | null;
  socialMediaId: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  credit: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  isPressRelease: boolean;
  featured: boolean;
  appliesTo: { models?: string; years?: string; engines?: string } | null;
  reviewedAt: string | null;
  scheduledFor: Date | null;
  publishedAt: Date | null;
  updatedAt: Date;
  author: string | null;
  revisions: { version: number; createdAt: Date; editor: string | null; title: string }[];
}

export async function getAdminPost(sql: Sql, id: string): Promise<AdminPost | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [p] = await sql`
    select p.*, a.display_name as author_name,
      coalesce((select array_agg(tag_id) from mbs.post_tags where post_id = p.id), '{}') as tag_ids,
      coalesce((select array_agg(model_id) from mbs.post_models where post_id = p.id), '{}') as model_ids
    from mbs.posts p left join mbs.profiles a on a.id = p.author_id
    where p.id = ${id}`;
  if (!p) return null;
  const revisions = await sql<AdminPost["revisions"]>`
    select r.version, r.created_at as "createdAt", e.display_name as editor, r.title
    from mbs.post_revisions r left join mbs.profiles e on e.id = r.editor_id
    where r.post_id = ${id} order by r.version desc limit 30`;
  return {
    id: p.id,
    type: p.type,
    status: p.status,
    slug: p.slug,
    title: p.title,
    dek: p.dek,
    body: p.body,
    categoryId: p.category_id,
    tagIds: p.tag_ids,
    modelIds: p.model_ids,
    featuredMediaId: p.featured_media_id,
    socialMediaId: p.social_media_id,
    seoTitle: p.seo_title,
    seoDescription: p.seo_description,
    credit: p.credit,
    sourceName: p.source_name,
    sourceUrl: p.source_url,
    isPressRelease: p.is_press_release,
    featured: p.featured,
    appliesTo: p.applies_to,
    reviewedAt: p.reviewed_at ? new Date(p.reviewed_at).toISOString().slice(0, 10) : null,
    scheduledFor: p.scheduled_for,
    publishedAt: p.published_at,
    updatedAt: p.updated_at,
    author: p.author_name,
    revisions,
  };
}

/** JSON with sorted keys: jsonb reorders keys, so plain stringify would see changes that are not there. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

const isPublic = (status: string, scheduledFor: Date | null) =>
  status === "published" ||
  (status === "scheduled" && !!scheduledFor && scheduledFor.getTime() <= Date.now());

async function audit(
  tx: Tx,
  actor: string,
  action: string,
  id: string,
  before: unknown,
  after: unknown,
) {
  await tx`insert into mbs.audit_log (actor, action, entity, entity_id, before, after)
           values (${actor}, ${action}, 'post', ${id}, ${before === null ? null : tx.json(before as never)}, ${after === null ? null : tx.json(after as never)})`;
}

/** A slug free within the type ("titulo", "titulo-2"…). */
async function uniqueSlug(
  tx: Tx,
  type: string,
  slug: string,
  exceptId: string | null,
): Promise<string> {
  for (let i = 1; i < 100; i++) {
    const candidate = i === 1 ? slug : `${slug}-${i}`.slice(0, 120);
    const [taken] =
      await tx`select 1 from mbs.posts where type = ${type} and slug = ${candidate} and id is distinct from ${exceptId}`;
    if (!taken) return candidate;
  }
  throw new Error("No free slug");
}

export async function createPost(
  sql: Sql,
  input: { type: PostType; authorId: string; actor: string },
) {
  return sql.begin(async (tx) => {
    const body: BodyDoc = { type: "doc", content: [] };
    const slug = await uniqueSlug(tx, input.type, `rascunho-${Date.now().toString(36)}`, null);
    const [row] = await tx<{ id: string }[]>`
      insert into mbs.posts (type, status, slug, title, body, author_id)
      values (${input.type}, 'draft', ${slug}, 'Sem título', ${tx.json(body as never)}, ${input.authorId})
      returning id`;
    await audit(tx, input.actor, "post.create", row!.id, null, { type: input.type });
    return row!.id;
  });
}

export interface SaveResult {
  id: string;
  status: string;
  path: string;
  slug: string;
}

/**
 * Saves the editor. One transaction: post fields, tags and models, a new
 * revision when the text changed, a redirect when a public address changed
 * (D-10) and the audit log.
 */
export async function savePost(
  sql: Sql,
  id: string,
  input: PostInput,
  editor: { profileId: string; actor: string },
): Promise<SaveResult> {
  return sql.begin(async (tx) => {
    const [cur] = await tx`select * from mbs.posts where id = ${id} for update`;
    if (!cur) throw new Error("Post não encontrado.");
    const slug = await uniqueSlug(tx, input.type, input.slug, id);
    const status = nextStatus(input.action, cur.status);

    let publishedAt: Date | null = cur.published_at;
    let scheduledFor: Date | null = cur.scheduled_for;
    if (input.action === "publish") {
      publishedAt = cur.status === "published" && cur.published_at ? cur.published_at : new Date();
      scheduledFor = null;
    } else if (input.action === "schedule") {
      scheduledFor = input.scheduledFor;
      publishedAt = null;
    }

    const bodyText = bodyToText(input.body);
    await tx`
      update mbs.posts set
        type = ${input.type}, status = ${status}, slug = ${slug}, title = ${input.title}, dek = ${input.dek},
        body = ${tx.json(input.body as never)}, body_text = ${bodyText},
        category_id = ${input.categoryId}, featured_media_id = ${input.featuredMediaId},
        social_media_id = ${input.socialMediaId}, seo_title = ${input.seoTitle},
        seo_description = ${input.seoDescription}, credit = ${input.credit}, source_name = ${input.sourceName},
        source_url = ${input.sourceUrl}, is_press_release = ${input.isPressRelease}, featured = ${input.featured},
        applies_to = ${input.appliesTo ? tx.json(input.appliesTo) : null}, reviewed_at = ${input.reviewedAt},
        published_at = ${publishedAt}, scheduled_for = ${scheduledFor}
      where id = ${id}`;

    await tx`delete from mbs.post_tags where post_id = ${id}`;
    for (const tagId of new Set(input.tagIds)) {
      await tx`insert into mbs.post_tags (post_id, tag_id) values (${id}, ${tagId})`;
    }
    await tx`delete from mbs.post_models where post_id = ${id}`;
    for (const modelId of new Set(input.modelIds)) {
      await tx`insert into mbs.post_models (post_id, model_id) values (${id}, ${modelId}) on conflict do nothing`;
    }

    const textChanged =
      cur.title !== input.title ||
      (cur.dek ?? null) !== input.dek ||
      stableStringify(cur.body) !== stableStringify(input.body);
    if (textChanged) {
      const [{ v } = { v: 0 }] = await tx<{ v: number }[]>`
        select coalesce(max(version), 0)::int as v from mbs.post_revisions where post_id = ${id}`;
      await tx`insert into mbs.post_revisions (post_id, version, title, dek, body, editor_id)
               values (${id}, ${v + 1}, ${input.title}, ${input.dek}, ${tx.json(input.body as never)}, ${editor.profileId})`;
    }

    const oldPath = pathFor({ type: cur.type, slug: cur.slug });
    const newPath = pathFor({ type: input.type, slug });
    if (oldPath !== newPath && isPublic(cur.status, cur.scheduled_for)) {
      await tx`update mbs.redirects set to_path = ${newPath} where to_path = ${oldPath}`;
      await tx`insert into mbs.redirects (from_path, to_path) values (${oldPath}, ${newPath})
               on conflict (from_path) do update set to_path = excluded.to_path`;
    }
    await tx`delete from mbs.redirects where from_path = ${newPath}`;

    // Comments live in the forum: a public article gets its topic (D-85).
    if (isPublic(status, scheduledFor)) await ensureArticleTopic(tx, id);

    await audit(
      tx,
      editor.actor,
      `post.${input.action}`,
      id,
      { status: cur.status, slug: cur.slug, title: cur.title, type: cur.type },
      { status, slug, title: input.title, type: input.type, scheduledFor },
    );
    return { id, status, path: newPath, slug };
  });
}

/** Brings back the text of an old version (as a new version, nothing is lost). */
export async function restoreRevision(
  sql: Sql,
  id: string,
  version: number,
  editor: { profileId: string; actor: string },
) {
  return sql.begin(async (tx) => {
    const [rev] =
      await tx`select title, dek, body from mbs.post_revisions where post_id = ${id} and version = ${version}`;
    if (!rev) throw new Error("Versão não encontrada.");
    await tx`update mbs.posts set title = ${rev.title}, dek = ${rev.dek}, body = ${tx.json(rev.body)},
               body_text = ${bodyToText(rev.body as BodyDoc)} where id = ${id}`;
    const [{ v } = { v: 0 }] = await tx<{ v: number }[]>`
      select coalesce(max(version), 0)::int as v from mbs.post_revisions where post_id = ${id}`;
    await tx`insert into mbs.post_revisions (post_id, version, title, dek, body, editor_id)
             values (${id}, ${v + 1}, ${rev.title}, ${rev.dek}, ${tx.json(rev.body)}, ${editor.profileId})`;
    await audit(tx, editor.actor, "post.restore", id, null, { version });
  });
}

/** Only drafts can be deleted; anything that was public is unpublished instead. */
export async function deleteDraft(sql: Sql, id: string, actor: string) {
  return sql.begin(async (tx) => {
    const [cur] =
      await tx`select status, title, published_at from mbs.posts where id = ${id} for update`;
    if (!cur) return false;
    if (!["draft", "in_review"].includes(cur.status) || cur.published_at) {
      throw new Error("Só rascunhos que nunca foram publicados podem ser excluídos.");
    }
    await tx`delete from mbs.posts where id = ${id}`;
    await audit(tx, actor, "post.delete", id, { title: cur.title }, null);
    return true;
  });
}
