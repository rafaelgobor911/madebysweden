import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { asAnon, db, type Tx } from "@/lib/db/client";

import type { BodyDoc } from "./body";

/**
 * Public content reads. Every query runs as `anon` (RLS and column grants apply,
 * so drafts never leak) and is cached under the `content` tag: the admin panel
 * calls updateTag("content") after a change and the publish-scheduled job calls
 * revalidateTag. The short lifetime also picks up scheduled posts on its own.
 */

export const CONTENT_TAG = "content";

export type PostType = "news" | "feature" | "guide" | "page";

export const TYPE_PATH: Record<Exclude<PostType, "page">, string> = {
  news: "noticias",
  feature: "materias",
  guide: "guias",
};

export const TYPE_LABEL: Record<PostType, string> = {
  news: "Notícia",
  feature: "Matéria",
  guide: "Guia",
  page: "Página",
};

export interface MediaVariant {
  w: number;
  format: "webp" | "avif";
  path: string;
}

export interface Media {
  id: string;
  width: number;
  height: number;
  variants: MediaVariant[];
  alt: string;
  caption: string | null;
  credit: string | null;
  sourceUrl: string | null;
}

export interface PostSummary {
  id: string;
  type: PostType;
  slug: string;
  title: string;
  dek: string | null;
  publishedAt: Date;
  isPressRelease: boolean;
  category: { slug: string; name: string } | null;
  author: { handle: string; name: string } | null;
  featured: Media | null;
  /** Shown where the photo goes while a post has no image (first model or category). */
  plate: string;
  models: { id: string; name: string }[];
}

export interface Post extends PostSummary {
  body: BodyDoc;
  bodyText: string;
  seoTitle: string | null;
  seoDescription: string | null;
  social: Media | null;
  credit: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  appliesTo: { models?: string; years?: string; engines?: string } | null;
  reviewedAt: Date | null;
  forumTopicUrl: string | null;
  updatedAt: Date;
  tags: { slug: string; name: string }[];
  /** Media referenced by images and galleries inside the body. */
  bodyMedia: Record<string, Media>;
}

const CATEGORY_PLATE: Record<string, string> = {
  lancamentos: "Novo",
  "eletricos-e-hibridos": "Elétrico",
  "mercado-brasil": "Brasil",
  "tecnologia-e-seguranca": "Tecnologia",
  classicos: "Clássico",
  "manutencao-e-guias": "Oficina",
  "comunidade-e-eventos": "Encontro",
};

export const pathFor = (p: { type: PostType; slug: string }) =>
  p.type === "page" ? `/${p.slug}` : `/${TYPE_PATH[p.type]}/${p.slug}`;

// --- SQL fragments -----------------------------------------------------------

const PAGE_SIZE = 12;

type Row = Record<string, unknown>;

const mediaJson = (alias: string) => `
  case when ${alias}.id is null then null else json_build_object(
    'id', ${alias}.id, 'width', ${alias}.width, 'height', ${alias}.height, 'variants', ${alias}.variants,
    'alt', ${alias}.alt, 'caption', ${alias}.caption, 'credit', ${alias}.credit, 'sourceUrl', ${alias}.source_url
  ) end`;

const SUMMARY_COLUMNS = `
  p.id, p.type, p.slug, p.title, p.dek, p.is_press_release,
  coalesce(p.published_at, p.scheduled_for) as published_at,
  case when c.id is null then null else json_build_object('slug', c.slug, 'name', c.name) end as category,
  case when a.id is null then null else json_build_object('handle', a.handle, 'name', a.display_name) end as author,
  ${mediaJson("fm")} as featured,
  coalesce((
    select json_agg(json_build_object('id', vm.id, 'name', vm.name) order by vm.sort_order)
    from mbs.post_models pm join mbs.vehicle_models vm on vm.id = pm.model_id
    where pm.post_id = p.id
  ), '[]') as models`;

const SUMMARY_JOINS = `
  from mbs.posts p
  left join mbs.categories c on c.id = p.category_id
  left join mbs.profiles a on a.id = p.author_id
  left join mbs.media fm on fm.id = p.featured_media_id`;

function toSummary(r: Row): PostSummary {
  const category = r.category as PostSummary["category"];
  const models = (r.models ?? []) as PostSummary["models"];
  return {
    id: r.id as string,
    type: r.type as PostType,
    slug: r.slug as string,
    title: r.title as string,
    dek: (r.dek as string | null) ?? null,
    publishedAt: new Date(r.published_at as string),
    isPressRelease: Boolean(r.is_press_release),
    category,
    author: (r.author as PostSummary["author"]) ?? null,
    featured: (r.featured as Media | null) ?? null,
    models,
    plate: models[0]?.name ?? (category ? (CATEGORY_PLATE[category.slug] ?? category.name) : "MBS"),
  };
}

export interface ListFilter {
  type?: Exclude<PostType, "page">;
  types?: Exclude<PostType, "page">[];
  categorySlug?: string;
  tagSlug?: string;
  authorHandle?: string;
  modelId?: string;
  /** Archive: year and month (1–12). */
  year?: number;
  month?: number;
  excludeId?: string;
  page?: number;
  pageSize?: number;
}

async function listQuery(tx: Tx, f: ListFilter) {
  const pageSize = f.pageSize ?? PAGE_SIZE;
  const page = Math.max(1, f.page ?? 1);
  const types = f.type ? [f.type] : (f.types ?? ["news", "feature", "guide"]);
  const conditions = [tx`p.type in ${tx(types)}`];
  if (f.categorySlug) conditions.push(tx`c.slug = ${f.categorySlug}`);
  if (f.authorHandle) conditions.push(tx`a.handle = ${f.authorHandle}`);
  if (f.excludeId) conditions.push(tx`p.id <> ${f.excludeId}`);
  if (f.tagSlug) {
    conditions.push(
      tx`exists (select 1 from mbs.post_tags pt join mbs.tags t on t.id = pt.tag_id where pt.post_id = p.id and t.slug = ${f.tagSlug})`,
    );
  }
  if (f.modelId) {
    conditions.push(
      tx`exists (select 1 from mbs.post_models pm where pm.post_id = p.id and pm.model_id = ${f.modelId})`,
    );
  }
  if (f.year) {
    const start = new Date(Date.UTC(f.year, (f.month ?? 1) - 1, 1, 3));
    const end = f.month
      ? new Date(Date.UTC(f.year, f.month, 1, 3))
      : new Date(Date.UTC(f.year + 1, 0, 1, 3));
    conditions.push(
      tx`coalesce(p.published_at, p.scheduled_for) >= ${start} and coalesce(p.published_at, p.scheduled_for) < ${end}`,
    );
  }
  const where = conditions.reduce((acc, c) => tx`${acc} and ${c}`);
  const result = await tx`
    select ${tx.unsafe(SUMMARY_COLUMNS)}, count(*) over () as total
    ${tx.unsafe(SUMMARY_JOINS)}
    where ${where}
    order by coalesce(p.published_at, p.scheduled_for) desc, p.id
    limit ${pageSize} offset ${(page - 1) * pageSize}`;
  const total = Number(result[0]?.total ?? 0);
  return {
    items: result.map(toSummary),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listPosts(filter: ListFilter = {}) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return asAnon((tx) => listQuery(tx, filter));
}

/** The home's main highlight: the most recent public featured post, else the latest feature or guide. */
export async function getHomeHighlight(): Promise<PostSummary | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return asAnon(async (tx) => {
    const [row] = await tx`
      select ${tx.unsafe(SUMMARY_COLUMNS)} ${tx.unsafe(SUMMARY_JOINS)}
      where p.type in ('news', 'feature', 'guide')
      order by p.featured desc, (p.type <> 'news') desc, coalesce(p.published_at, p.scheduled_for) desc
      limit 1`;
    return row ? toSummary(row) : null;
  });
}

export async function getPost(type: PostType, slug: string): Promise<Post | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return asAnon(async (tx) => {
    const [r] = await tx`
      select ${tx.unsafe(SUMMARY_COLUMNS)},
        p.body, p.body_text, p.seo_title, p.seo_description, p.credit, p.source_name, p.source_url,
        p.applies_to, p.reviewed_at, p.forum_topic_url, p.updated_at,
        ${tx.unsafe(mediaJson("sm"))} as social,
        coalesce((
          select json_agg(json_build_object('slug', t.slug, 'name', t.name) order by t.name)
          from mbs.post_tags pt join mbs.tags t on t.id = pt.tag_id where pt.post_id = p.id
        ), '[]') as tags
      ${tx.unsafe(SUMMARY_JOINS)}
      left join mbs.media sm on sm.id = p.social_media_id
      where p.type = ${type} and p.slug = ${slug}`;
    if (!r) return null;
    const body = r.body as BodyDoc;
    const ids = collectMediaIds(body);
    const media = ids.length
      ? await tx`select ${tx.unsafe(mediaJson("m"))} as m from mbs.media m where m.id in ${tx(ids)}`
      : [];
    return {
      ...toSummary(r),
      body,
      bodyText: r.body_text as string,
      seoTitle: (r.seo_title as string | null) ?? null,
      seoDescription: (r.seo_description as string | null) ?? null,
      social: (r.social as Media | null) ?? null,
      credit: (r.credit as string | null) ?? null,
      sourceName: (r.source_name as string | null) ?? null,
      sourceUrl: (r.source_url as string | null) ?? null,
      appliesTo: (r.applies_to as Post["appliesTo"]) ?? null,
      reviewedAt: r.reviewed_at ? new Date(r.reviewed_at as string) : null,
      forumTopicUrl: (r.forum_topic_url as string | null) ?? null,
      updatedAt: new Date(r.updated_at as string),
      tags: r.tags as Post["tags"],
      bodyMedia: Object.fromEntries(media.map((row) => [(row.m as Media).id, row.m as Media])),
    };
  });
}

function collectMediaIds(node: {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: unknown[];
}): string[] {
  const own =
    node.type === "image" && typeof node.attrs?.mediaId === "string"
      ? [node.attrs.mediaId]
      : node.type === "gallery" && Array.isArray(node.attrs?.mediaIds)
        ? (node.attrs.mediaIds as string[])
        : [];
  const nested = (node.content ?? []).flatMap((c) => collectMediaIds(c as typeof node));
  return [...new Set([...own, ...nested])].filter((id) => /^[0-9a-f-]{36}$/.test(id));
}

/** Slugs to prerender at build time (with Cache Components the list cannot be empty). */
export async function recentSlugs(type: PostType, limit = 50): Promise<{ slug: string }[]> {
  const rows = await asAnon(
    (tx) => tx<{ slug: string }[]>`
      select slug from mbs.posts where type = ${type}
      order by coalesce(published_at, scheduled_for) desc limit ${limit}`,
  );
  return rows.length ? rows.map((r) => ({ slug: r.slug })) : [{ slug: "sem-conteudo" }];
}

export async function searchPosts(q: string, page = 1) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const query = q.trim().slice(0, 120);
  if (!query) return { items: [] as PostSummary[], total: 0, page: 1, pages: 1 };
  return asAnon(async (tx) => {
    const pageSize = PAGE_SIZE;
    const rows = await tx`
      select ${tx.unsafe(SUMMARY_COLUMNS)}, count(*) over () as total
      ${tx.unsafe(SUMMARY_JOINS)}
      where p.type in ('news', 'feature', 'guide')
        and (p.search_vector @@ websearch_to_tsquery('mbs.pt_unaccent', ${query})
             or mbs.normalize_text(${query}) operator(extensions.<%) mbs.normalize_text(p.title))
      order by ts_rank(p.search_vector, websearch_to_tsquery('mbs.pt_unaccent', ${query})) desc,
        extensions.word_similarity(mbs.normalize_text(${query}), mbs.normalize_text(p.title)) desc,
        coalesce(p.published_at, p.scheduled_for) desc
      limit ${pageSize} offset ${(Math.max(1, page) - 1) * pageSize}`;
    const total = Number(rows[0]?.total ?? 0);
    return {
      items: rows.map(toSummary),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / pageSize)),
    };
  });
}

// --- Catalog -----------------------------------------------------------------

export async function listCategories() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return asAnon(
    (tx) => tx<{ slug: string; name: string; description: string | null }[]>`
      select slug, name, description from mbs.categories order by sort_order, name`,
  );
}

export async function getCategory(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const [row] = await asAnon(
    (tx) => tx<{ slug: string; name: string; description: string | null }[]>`
      select slug, name, description from mbs.categories where slug = ${slug}`,
  );
  return row ?? null;
}

export async function getTag(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const [row] = await asAnon(
    (tx) =>
      tx<{ slug: string; name: string }[]>`select slug, name from mbs.tags where slug = ${slug}`,
  );
  return row ?? null;
}

export async function getAuthor(handle: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const [row] = await asAnon(
    (tx) => tx<{ handle: string; name: string; bio: string | null; role: string }[]>`
      select handle, display_name as name, bio, role from mbs.profiles where handle = ${handle}`,
  );
  return row ?? null;
}

export interface ModelSummary {
  id: string;
  name: string;
  family: "atual" | "eletricos" | "2000-2018" | "classicos";
  brazil: boolean;
  inBmv: boolean;
}

export interface ModelHub extends ModelSummary {
  intro: string | null;
  bodyTypes: string[];
  engines: { name: string; fuel: string }[];
  generations: {
    name: string;
    yearStart: number;
    yearEnd: number | null;
    platform: string | null;
  }[];
}

export async function listModels(): Promise<ModelSummary[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const rows = await asAnon(
    (tx) => tx`
      select id, name, family, brazil, in_bmv from mbs.vehicle_models
      where parent_id is null order by sort_order`,
  );
  return rows.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    family: r.family as ModelSummary["family"],
    brazil: Boolean(r.brazil),
    inBmv: Boolean(r.in_bmv),
  }));
}

export async function getModel(id: string): Promise<ModelHub | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return asAnon(async (tx) => {
    const [m] = await tx`
      select id, name, family, brazil, in_bmv, intro, body_types, engines_summary from mbs.vehicle_models where id = ${id}`;
    if (!m) return null;
    const gens = await tx`
      select name, year_start, year_end, platform from mbs.vehicle_generations
      where model_id = ${id} and brazil order by sort_order`;
    return {
      id: m.id as string,
      name: m.name as string,
      family: m.family as ModelSummary["family"],
      brazil: Boolean(m.brazil),
      inBmv: Boolean(m.in_bmv),
      intro: (m.intro as string | null) ?? null,
      bodyTypes: m.body_types as string[],
      engines: m.engines_summary as ModelHub["engines"],
      generations: gens.map((g) => ({
        name: g.name as string,
        yearStart: g.year_start as number,
        yearEnd: (g.year_end as number | null) ?? null,
        platform: (g.platform as string | null) ?? null,
      })),
    };
  });
}

export async function modelIds(): Promise<{ modelo: string }[]> {
  const rows = await asAnon(
    (tx) => tx<{ id: string }[]>`select id from mbs.vehicle_models where parent_id is null`,
  );
  return rows.length ? rows.map((r) => ({ modelo: r.id })) : [{ modelo: "xc60" }];
}

/** Months with public posts, newest first (archive). */
export async function archiveMonths() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const rows = await asAnon(
    (tx) => tx<{ year: number; month: number; count: string }[]>`
      select extract(year from d)::int as year, extract(month from d)::int as month, count(*)::text as count
      from (select coalesce(published_at, scheduled_for) at time zone 'America/Sao_Paulo' as d
            from mbs.posts where type in ('news', 'feature', 'guide')) x
      group by 1, 2 order by 1 desc, 2 desc`,
  );
  return rows.map((r) => ({ year: r.year, month: r.month, count: Number(r.count) }));
}

/** Everything indexable, for sitemap.xml. */
export async function sitemapEntries() {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  return asAnon(async (tx) => {
    const posts = await tx<{ type: PostType; slug: string; updated_at: Date }[]>`
      select type, slug, updated_at from mbs.posts order by coalesce(published_at, scheduled_for) desc`;
    const categories = await tx<{ slug: string }[]>`select slug from mbs.categories`;
    const models = await tx<
      { id: string }[]
    >`select id from mbs.vehicle_models where parent_id is null`;
    // Forum: areas and topics (RLS leaves hidden topics and inactive areas out).
    const forumCategories = await tx<{ slug: string }[]>`
      select slug from mbs.forum_categories order by sort_order`;
    const forumTopics = await tx<{ slug: string; number: number; last_post_at: Date }[]>`
      select slug, number, last_post_at from mbs.forum_topics order by last_post_at desc limit 5000`;
    // Parts classifieds: only ads that are up.
    const parts = await tx<{ slug: string; number: number; updated_at: Date }[]>`
      select slug, number, updated_at from mbs.part_listings where status = 'active'
      order by created_at desc limit 5000`;
    return { posts, categories, models, forumCategories, forumTopics, parts };
  });
}

// --- Settings (server role: app_settings is not readable by anon) -----------

export async function adsEnabled(): Promise<boolean> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CONTENT_TAG);
  const [row] = await db()<
    { value: unknown }[]
  >`select value from mbs.app_settings where key = 'ads_enabled'`;
  return row?.value === true;
}

export async function redirectFor(path: string): Promise<string | null> {
  const [row] = await asAnon(
    (tx) => tx<{ to_path: string }[]>`select to_path from mbs.redirects where from_path = ${path}`,
  );
  return row?.to_path ?? null;
}
