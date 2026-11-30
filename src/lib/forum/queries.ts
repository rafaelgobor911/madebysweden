import "server-only";

/**
 * Public reads of the forum, as anon (RLS: hidden topics and removed replies
 * never come out). Not cached: every reply changes counts and order, and the
 * pages are per-visitor anyway (reactions, follow buttons). Each read starts
 * with connection(), so pages render it at request time (inside <Suspense>).
 */
import { connection } from "next/server";

import { type BodyDoc } from "@/lib/content/body";
import { asAnon, db, type Tx } from "@/lib/db/client";
import type { MemberPhoto } from "@/lib/members/garage";

import { levelFor } from "./levels";
import { articlePath, topicNumber, topicPath } from "./paths";
import { type ForumActor, isForumStaff } from "./rules";

export type TopicKind = "discussion" | "question" | "project" | "event";

export const KIND_LABEL: Record<TopicKind, string> = {
  discussion: "Discussão",
  question: "Pergunta técnica",
  project: "Projeto",
  event: "Evento",
};

export { topicNumber, topicPath };

export const PAGE_SIZE = 25;

export interface ForumAuthor {
  id: string;
  handle: string;
  name: string;
  avatar: MemberPhoto | null;
  /** The main car of the garage: "XC60 T8 2019". */
  car: string | null;
  since: Date;
  reputation: number;
  /** level name (levels.ts) */
  level: string;
  /** a team account (moderator, editor, admin): shows "Equipe" instead of the level */
  team: boolean;
}

export interface SectionWithCategories {
  id: string;
  name: string;
  description: string | null;
  categories: CategoryRow[];
}

export interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sectionId: string;
  sectionName: string;
  modelIds: string[];
  staffOnly: boolean;
  topicsCount: number;
  postsCount: number;
  lastPostAt: Date | null;
  lastTopic: { title: string; path: string } | null;
}

export interface TopicListItem {
  id: string;
  number: number;
  slug: string;
  path: string;
  title: string;
  kind: TopicKind;
  status: string;
  pinned: boolean;
  solved: boolean;
  category: { slug: string; name: string };
  author: { handle: string; name: string; car: string | null } | null;
  repliesCount: number;
  viewsCount: number;
  lastPostAt: Date;
  createdAt: Date;
  modelId: string | null;
  year: number | null;
  engine: string | null;
}

const LIST_COLUMNS = `
  t.id, t.number, t.slug, t.title, t.kind, t.status, t.pinned, (t.solution_post_id is not null) as solved,
  c.slug as category_slug, c.name as category_name, t.replies_count, t.views_count, t.last_post_at,
  t.created_at, t.model_id, t.year, t.engine,
  a.handle as author_handle, a.display_name as author_name,
  (select concat_ws(' ', m.name, g.version, g.year) from mbs.garage_vehicles g
     join mbs.vehicle_models m on m.id = g.model_id
     where g.profile_id = t.author_id and g.is_primary limit 1) as author_car`;

const LIST_JOINS = `
  from mbs.forum_topics t
  join mbs.forum_categories c on c.id = t.category_id
  left join mbs.profiles a on a.id = t.author_id`;

type Row = Record<string, unknown>;

function toListItem(r: Row): TopicListItem {
  return {
    id: r.id as string,
    number: r.number as number,
    slug: r.slug as string,
    path: topicPath({ slug: r.slug as string, number: r.number as number }),
    title: r.title as string,
    kind: r.kind as TopicKind,
    status: r.status as string,
    pinned: r.pinned as boolean,
    solved: r.solved as boolean,
    category: { slug: r.category_slug as string, name: r.category_name as string },
    author: r.author_handle
      ? {
          handle: r.author_handle as string,
          name: r.author_name as string,
          car: (r.author_car as string) || null,
        }
      : null,
    repliesCount: r.replies_count as number,
    viewsCount: r.views_count as number,
    lastPostAt: r.last_post_at as Date,
    createdAt: r.created_at as Date,
    modelId: (r.model_id as string) ?? null,
    year: (r.year as number) ?? null,
    engine: (r.engine as string) ?? null,
  };
}

export async function listSections(): Promise<SectionWithCategories[]> {
  await connection();
  return asAnon(async (tx) => {
    const sections = await tx<{ id: string; name: string; description: string | null }[]>`
      select id, name, description from mbs.forum_sections order by sort_order`;
    const categories = await categoryRows(tx);
    return sections.map((s) => ({
      ...s,
      categories: categories.filter((c) => c.sectionId === s.id),
    }));
  });
}

async function categoryRows(tx: Tx, slug?: string): Promise<CategoryRow[]> {
  const rows = await tx<Row[]>`
    select c.id, c.slug, c.name, c.description, c.section_id, s.name as section_name, c.model_ids,
      c.staff_only, c.topics_count, c.posts_count, c.last_post_at,
      (select json_build_object('title', t.title, 'slug', t.slug, 'number', t.number)
         from mbs.forum_topics t where t.category_id = c.id order by t.last_post_at desc limit 1) as last_topic
    from mbs.forum_categories c join mbs.forum_sections s on s.id = c.section_id
    where ${slug ? tx`c.slug = ${slug}` : tx`true`}
    order by s.sort_order, c.sort_order`;
  return rows.map((r) => {
    const last = r.last_topic as { title: string; slug: string; number: number } | null;
    return {
      id: r.id as string,
      slug: r.slug as string,
      name: r.name as string,
      description: (r.description as string) ?? null,
      sectionId: r.section_id as string,
      sectionName: r.section_name as string,
      modelIds: r.model_ids as string[],
      staffOnly: r.staff_only as boolean,
      topicsCount: r.topics_count as number,
      postsCount: r.posts_count as number,
      lastPostAt: (r.last_post_at as Date) ?? null,
      lastTopic: last ? { title: last.title, path: topicPath(last) } : null,
    };
  });
}

/** Forum areas about a model (model hubs link to them). */
export async function categoriesForModel(modelId: string) {
  await connection();
  return asAnon(
    (tx) => tx<{ slug: string; name: string }[]>`
      select slug, name from mbs.forum_categories
      where ${modelId} = any(model_ids) order by sort_order`,
  );
}

export async function getForumCategory(slug: string): Promise<CategoryRow | null> {
  await connection();
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  return asAnon(async (tx) => (await categoryRows(tx, slug))[0] ?? null);
}

export interface TopicFilter {
  categoryId?: string;
  modelIds?: string[];
  kind?: TopicKind;
  solved?: boolean;
  /** Free text: topics whose title, engine, text or replies match. */
  q?: string;
  engine?: string;
  authorId?: string;
  page?: number;
  pageSize?: number;
}

export async function listTopics(filter: TopicFilter = {}) {
  await connection();
  const pageSize = filter.pageSize ?? PAGE_SIZE;
  const page = Math.max(1, filter.page ?? 1);
  const q = filter.q?.trim().slice(0, 120) ?? "";
  return asAnon(async (tx) => {
    const conditions = [tx`true`];
    if (filter.categoryId) conditions.push(tx`t.category_id = ${filter.categoryId}`);
    if (filter.modelIds?.length) conditions.push(tx`t.model_id in ${tx(filter.modelIds)}`);
    if (filter.kind) conditions.push(tx`t.kind = ${filter.kind}`);
    if (filter.solved === true) conditions.push(tx`t.solution_post_id is not null`);
    if (filter.solved === false)
      conditions.push(tx`t.kind = 'question' and t.solution_post_id is null`);
    if (filter.authorId) conditions.push(tx`t.author_id = ${filter.authorId}`);
    if (filter.engine?.trim()) {
      conditions.push(
        tx`mbs.normalize_text(coalesce(t.engine, '')) like '%' || mbs.normalize_text(${filter.engine.trim()}) || '%'`,
      );
    }
    if (q) {
      conditions.push(tx`(
        t.search_vector @@ websearch_to_tsquery('mbs.pt_unaccent', ${q})
        or mbs.normalize_text(${q}) operator(extensions.<%) mbs.normalize_text(t.title)
        or exists (select 1 from mbs.forum_posts p where p.topic_id = t.id
                   and p.search_vector @@ websearch_to_tsquery('mbs.pt_unaccent', ${q})))`);
    }
    const where = conditions.reduce((acc, c) => tx`${acc} and ${c}`);
    const order = q
      ? tx`ts_rank(t.search_vector, websearch_to_tsquery('mbs.pt_unaccent', ${q})) desc,
           extensions.word_similarity(mbs.normalize_text(${q}), mbs.normalize_text(t.title)) desc, t.last_post_at desc`
      : filter.categoryId
        ? tx`t.pinned desc, t.last_post_at desc`
        : tx`t.last_post_at desc`;
    const rows = await tx<Row[]>`
      select ${tx.unsafe(LIST_COLUMNS)}, count(*) over () as total
      ${tx.unsafe(LIST_JOINS)}
      where ${where}
      order by ${order}
      limit ${pageSize} offset ${(page - 1) * pageSize}`;
    const total = Number(rows[0]?.total ?? 0);
    return {
      items: rows.map(toListItem),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / pageSize)),
    };
  });
}

// --- Topic page ---------------------------------------------------------------------

export interface PostItem {
  id: string;
  /** "pending" and "hidden" only reach their author or the team. */
  status: "visible" | "pending" | "hidden";
  author: ForumAuthor | null;
  body: BodyDoc;
  createdAt: Date;
  editedAt: Date | null;
  quote: { id: string; authorHandle: string | null; excerpt: string } | null;
  likes: number;
  useful: number;
}

export interface TopicDetail extends TopicListItem {
  authorId: string | null;
  categoryId: string;
  categoryStaffOnly: boolean;
  sectionName: string;
  body: BodyDoc;
  bodyText: string;
  editedAt: Date | null;
  solutionPostId: string | null;
  modelName: string | null;
  generationName: string | null;
  km: number | null;
  eventStartsAt: Date | null;
  eventPlace: string | null;
  article: { title: string; path: string } | null;
  authorProfile: ForumAuthor | null;
  likes: number;
  useful: number;
  posts: PostItem[];
}

async function authors(tx: Tx, ids: string[]): Promise<Map<string, ForumAuthor>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const rows = await tx<Row[]>`
    select p.id, p.handle, p.display_name, p.created_at, p.reputation, p.role,
      (select row_to_json(ph) from (select id, variants, width, height, alt, vehicle_id as "vehicleId"
         from mbs.member_photos where id = p.avatar_photo_id) ph) as avatar,
      (select concat_ws(' ', m.name, g.version, g.year) from mbs.garage_vehicles g
         join mbs.vehicle_models m on m.id = g.model_id where g.profile_id = p.id and g.is_primary limit 1) as car
    from mbs.profiles p where p.id in ${tx(unique)}`;
  return new Map(
    rows.map((r) => [
      r.id as string,
      {
        id: r.id as string,
        handle: r.handle as string,
        name: r.display_name as string,
        avatar: (r.avatar as MemberPhoto) ?? null,
        car: (r.car as string) || null,
        since: r.created_at as Date,
        reputation: Number(r.reputation ?? 0),
        level: levelFor(Number(r.reputation ?? 0)).name,
        team: isForumStaff(r.role as ForumActor["role"]),
      },
    ]),
  );
}

async function reactionCounts(tx: Tx, kind: "topic" | "post", ids: string[]) {
  const counts = new Map<string, { likes: number; useful: number }>();
  if (!ids.length) return counts;
  const rows = await tx<{ target_id: string; kind: string; n: number }[]>`
    select target_id, kind, count(*)::int as n from mbs.forum_reactions
    where target_kind = ${kind} and target_id in ${tx(ids)} group by target_id, kind`;
  for (const r of rows) {
    const c = counts.get(r.target_id) ?? { likes: 0, useful: 0 };
    if (r.kind === "like") c.likes = r.n;
    else c.useful = r.n;
    counts.set(r.target_id, c);
  }
  return counts;
}

/**
 * A topic with its replies. Visitors get only what is public (RLS). With a
 * viewer, their own pending posts come too, and the team also sees pending and
 * hidden ones (marked on the page).
 */
export async function getTopic(
  number: number,
  viewer?: { profileId: string; staff: boolean },
): Promise<TopicDetail | null> {
  await connection();
  const run = viewer ? <T>(fn: (tx: Tx) => Promise<T>) => db().begin(fn) as Promise<T> : asAnon;
  const me = viewer?.profileId ?? "00000000-0000-0000-0000-000000000000";
  const staff = viewer?.staff ?? false;
  return run(async (tx) => {
    const [r] = await tx<Row[]>`
      select ${tx.unsafe(LIST_COLUMNS)}, t.author_id, t.category_id, c.staff_only, s.name as section_name,
        t.body, t.body_text, t.edited_at, t.solution_post_id, t.km, t.event_starts_at, t.event_place,
        m.name as model_name, gen.name as generation_name,
        (select json_build_object('title', ap.title, 'type', ap.type, 'slug', ap.slug)
           from mbs.posts ap where ap.id = t.article_post_id) as article
      ${tx.unsafe(LIST_JOINS)}
      join mbs.forum_sections s on s.id = c.section_id
      left join mbs.vehicle_models m on m.id = t.model_id
      left join mbs.vehicle_generations gen on gen.id = t.generation_id
      where t.number = ${number}
        and (t.status in ('open', 'closed')
             or (t.status = 'pending' and (t.author_id = ${me} or ${staff}))
             or (t.status = 'hidden' and ${staff}))`;
    if (!r) return null;
    const posts = await tx<Row[]>`
      select p.id, p.status, p.author_id, p.body, p.created_at, p.edited_at, p.quote_post_id,
        q.author_id as quote_author_id,
        case when q.status = 'visible' then left(q.body_text, 400) end as quote_excerpt
      from mbs.forum_posts p left join mbs.forum_posts q on q.id = p.quote_post_id
      where p.topic_id = ${r.id as string}
        and (p.status = 'visible'
             or (p.status = 'pending' and (p.author_id = ${me} or ${staff}))
             or (p.status = 'hidden' and ${staff}))
      order by p.created_at`;
    const people = await authors(tx, [
      r.author_id as string,
      ...posts.map((p) => p.author_id as string),
      ...posts.map((p) => p.quote_author_id as string),
    ]);
    const topicReactions = await reactionCounts(tx, "topic", [r.id as string]);
    const postReactions = await reactionCounts(
      tx,
      "post",
      posts.map((p) => p.id as string),
    );
    const article = r.article as { title: string; type: string; slug: string } | null;
    return {
      ...toListItem(r),
      authorId: (r.author_id as string) ?? null,
      categoryId: r.category_id as string,
      categoryStaffOnly: r.staff_only as boolean,
      sectionName: r.section_name as string,
      body: r.body as BodyDoc,
      bodyText: r.body_text as string,
      editedAt: (r.edited_at as Date) ?? null,
      solutionPostId: (r.solution_post_id as string) ?? null,
      modelName: (r.model_name as string) ?? null,
      generationName: (r.generation_name as string) ?? null,
      km: (r.km as number) ?? null,
      eventStartsAt: (r.event_starts_at as Date) ?? null,
      eventPlace: (r.event_place as string) ?? null,
      article: article ? { title: article.title, path: articlePath(article) } : null,
      authorProfile: people.get(r.author_id as string) ?? null,
      likes: topicReactions.get(r.id as string)?.likes ?? 0,
      useful: topicReactions.get(r.id as string)?.useful ?? 0,
      posts: posts.map((p) => ({
        id: p.id as string,
        status: p.status as PostItem["status"],
        author: people.get(p.author_id as string) ?? null,
        body: p.body as BodyDoc,
        createdAt: p.created_at as Date,
        editedAt: (p.edited_at as Date) ?? null,
        quote: p.quote_post_id
          ? {
              id: p.quote_post_id as string,
              authorHandle: people.get(p.quote_author_id as string)?.handle ?? null,
              excerpt: (p.quote_excerpt as string) ?? "",
            }
          : null,
        likes: postReactions.get(p.id as string)?.likes ?? 0,
        useful: postReactions.get(p.id as string)?.useful ?? 0,
      })),
    };
  });
}

/** Member photos used as images in a topic (the renderer needs their sizes). */
export async function forumMedia(docs: BodyDoc[]) {
  const ids = new Set<string>();
  const walk = (node: { type: string; attrs?: Record<string, unknown>; content?: unknown[] }) => {
    if (node.type === "image" && typeof node.attrs?.mediaId === "string")
      ids.add(node.attrs.mediaId);
    for (const child of (node.content ?? []) as (typeof node)[]) walk(child);
  };
  for (const d of docs) walk(d);
  const list = [...ids].filter((id) => /^[0-9a-f-]{36}$/.test(id));
  if (!list.length) return {};
  const rows = await asAnon(
    (tx) => tx<
      {
        id: string;
        width: number;
        height: number;
        variants: MemberPhoto["variants"];
        alt: string;
      }[]
    >`
      select id, width, height, variants, alt from mbs.member_photos where kind = 'forum' and id in ${tx(list)}`,
  );
  return Object.fromEntries(
    rows.map((r) => [r.id, { ...r, caption: null, credit: null, sourceUrl: null }]),
  );
}

/** What the signed-in member did on this page: their reactions and whether they follow it. */
export async function viewerState(profileId: string, topicId: string, postIds: string[]) {
  const sql = db();
  const reactions = await sql<{ target_kind: string; target_id: string; kind: string }[]>`
    select target_kind, target_id, kind from mbs.forum_reactions
    where profile_id = ${profileId} and ((target_kind = 'topic' and target_id = ${topicId})
      or (target_kind = 'post' and target_id in ${sql(postIds.length ? postIds : ["00000000-0000-0000-0000-000000000000"])}))`;
  const [follow] =
    await sql`select 1 from mbs.forum_subscriptions where profile_id = ${profileId} and topic_id = ${topicId}`;
  return {
    reacted: new Set(reactions.map((r) => `${r.target_kind}:${r.target_id}:${r.kind}`)),
    following: Boolean(follow),
  };
}

export async function followsCategory(profileId: string, categoryId: string) {
  const [row] =
    await db()`select 1 from mbs.forum_subscriptions where profile_id = ${profileId} and category_id = ${categoryId}`;
  return Boolean(row);
}

/** Recent topics and replies of a member (public profile). */
export async function memberActivity(profileId: string, limit = 10) {
  await connection();
  return asAnon(async (tx) => {
    const rows = await tx<
      { kind: string; title: string; slug: string; number: number; at: Date }[]
    >`
      (select 'topic' as kind, t.title, t.slug, t.number, t.created_at as at
         from mbs.forum_topics t where t.author_id = ${profileId})
      union all
      (select 'reply' as kind, t.title, t.slug, t.number, p.created_at as at
         from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id where p.author_id = ${profileId})
      order by at desc limit ${limit}`;
    return rows.map((r) => ({
      kind: r.kind as "topic" | "reply",
      title: r.title,
      path: topicPath(r),
      at: r.at,
    }));
  });
}
