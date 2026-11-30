import "server-only";

/**
 * Writing in the forum: topics, replies, edits (with history), reactions,
 * solutions, following and the staff tools. Every function gets the database
 * handle (integration tests pass their own) and the actor, and checks the
 * permission itself: Server Actions only translate forms.
 *
 * Phase 6: a write first asks where its author stands (sanctions, level, new
 * member), then checks the text against the blocked lists. A new member's
 * first posts, and texts with a term under review, wait for the team
 * ("pending"); followers hear about them only when they are approved.
 */
import type postgres from "postgres";

import { type BodyDoc, slugify } from "@/lib/content/body";

import { POINTS } from "./levels";
import { linkMentions, mentionedHandles, sanitizeForumBody } from "./body";
import { topicPath } from "./paths";
import type { TopicKind } from "./queries";
import {
  canEdit,
  type ForumActor,
  isForumStaff,
  parseLocalDateTime,
  type TopicFormInput,
} from "./rules";
import { judgeContent, spamLists } from "./spam";
import { type Gate, introMessage, memberGate, recomputeReputation } from "./standing";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

export class ForumError extends Error {}

// --- Shared helpers ---------------------------------------------------------------------

/** Photo ids the author may put in a text: their own forum photos and those already in it. */
async function imagePolicy(sql: Sql | Tx, profileId: string, raw: unknown, previous: BodyDoc[]) {
  const ids = new Set<string>();
  const collect = (n: unknown) => {
    if (!n || typeof n !== "object") return;
    const node = n as { type?: string; attrs?: { mediaId?: unknown }; content?: unknown[] };
    if (node.type === "image" && typeof node.attrs?.mediaId === "string")
      ids.add(node.attrs.mediaId);
    node.content?.forEach(collect);
  };
  collect(typeof raw === "string" ? safeJson(raw) : raw);
  const kept = new Set<string>();
  previous.forEach((d) => {
    const walk = (n: { type: string; attrs?: Record<string, unknown>; content?: unknown[] }) => {
      if (n.type === "image" && typeof n.attrs?.mediaId === "string") kept.add(n.attrs.mediaId);
      (n.content as (typeof n)[] | undefined)?.forEach(walk);
    };
    walk(d);
  });
  const candidates = [...ids].filter((id) => /^[0-9a-f-]{36}$/.test(id) && !kept.has(id));
  const own = candidates.length
    ? await sql<{ id: string }[]>`
        select id from mbs.member_photos
        where kind = 'forum' and profile_id = ${profileId} and id in ${sql(candidates)}`
    : [];
  const allowed = new Set([...kept, ...own.map((r) => r.id)]);
  return (id: string) => allowed.has(id);
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/** Members mentioned in a text (onboarded, not the author). */
async function mentionIds(
  sql: Sql | Tx,
  doc: BodyDoc,
  authorId: string | null,
  skip = new Set<string>(),
) {
  const handles = mentionedHandles(doc).filter((h) => !skip.has(h));
  if (!handles.length) return [];
  const found = await sql<{ id: string }[]>`
    select id from mbs.profiles where handle in ${sql(handles)} and onboarded_at is not null`;
  return found.map((f) => f.id).filter((id) => id !== authorId);
}

/** Cleans the text, links the @mentions of real members and returns who was mentioned. */
async function prepareBody(
  sql: Sql | Tx,
  authorId: string,
  raw: unknown,
  previous: BodyDoc[] = [],
) {
  const clean = sanitizeForumBody(raw, await imagePolicy(sql, authorId, raw, previous));
  const handles = mentionedHandles(clean.doc);
  const found = handles.length
    ? await sql<{ id: string; handle: string }[]>`
        select id, handle from mbs.profiles
        where handle in ${sql(handles)} and onboarded_at is not null`
    : [];
  const doc = linkMentions(clean.doc, new Set(found.map((f) => f.handle)));
  const before = new Set(previous.flatMap((d) => mentionedHandles(d)));
  return {
    doc,
    text: clean.text,
    images: clean.imageIds.length,
    // only people not mentioned before are notified again after an edit
    mentioned: found.filter((f) => f.id !== authorId && !before.has(f.handle)).map((f) => f.id),
  };
}

/** Hosts of this deployment (staging, preview): links to them count as internal. */
function siteHosts(): string[] {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    return url ? [new URL(url).hostname] : [];
  } catch {
    return [];
  }
}

/**
 * Refuses (throws) or holds a text: blocked term or domain, links before the
 * level allows them, too many images. Returns why it must wait for the team.
 */
async function screen(
  tx: Tx,
  gate: Gate,
  body: { text: string; doc: BodyDoc; images: number },
  title?: string,
): Promise<"first_post" | "term" | null> {
  if (gate.staff) return null;
  const verdict = judgeContent(
    { text: body.text, title, doc: body.doc, images: body.images },
    await spamLists(tx),
    gate.permissions,
    siteHosts(),
  );
  if (verdict.refuse) throw new ForumError(verdict.refuse);
  if (gate.review) return "first_post";
  return verdict.review ? "term" : null;
}

async function follow(tx: Tx | Sql, profileId: string, topicId: string) {
  await tx`
    insert into mbs.forum_subscriptions (profile_id, topic_id) values (${profileId}, ${topicId})
    on conflict do nothing`;
}

interface NewNotification {
  profileId: string;
  kind: "reply" | "mention" | "solution" | "new_topic" | "approved" | "moderation" | "listing";
  topicId: string | null;
  postId?: string | null;
  message?: string | null;
}

/** One notification per person and post: a mention wins over a plain reply. */
export async function notify(tx: Tx, actorId: string | null, items: NewNotification[]) {
  const rank = {
    listing: 6,
    moderation: 5,
    approved: 4,
    mention: 3,
    solution: 2,
    reply: 1,
    new_topic: 0,
  };
  const best = new Map<string, NewNotification>();
  for (const n of items) {
    if (n.profileId === actorId) continue;
    const current = best.get(n.profileId);
    if (!current || rank[n.kind] > rank[current.kind]) best.set(n.profileId, n);
  }
  if (!best.size) return;
  const rows = [...best.values()].map((n) => ({
    profile_id: n.profileId,
    kind: n.kind,
    topic_id: n.topicId,
    post_id: n.postId ?? null,
    actor_id: actorId,
    message: n.message ?? null,
  }));
  await tx`insert into mbs.notifications ${tx(rows, "profile_id", "kind", "topic_id", "post_id", "actor_id", "message")}`;
}

/** A topic became public: the area's followers and the people mentioned hear about it. */
export async function topicPublished(tx: Tx, topicId: string) {
  const [t] = await tx<{ category_id: string; author_id: string | null; body: BodyDoc }[]>`
    select category_id, author_id, body from mbs.forum_topics where id = ${topicId}`;
  if (!t) return;
  await recountCategory(tx, t.category_id);
  const followers = await tx<{ profile_id: string }[]>`
    select profile_id from mbs.forum_subscriptions where category_id = ${t.category_id}`;
  const mentioned = await mentionIds(tx, t.body, t.author_id);
  await notify(tx, t.author_id, [
    ...followers.map((f) => ({ profileId: f.profile_id, kind: "new_topic" as const, topicId })),
    ...mentioned.map((id) => ({ profileId: id, kind: "mention" as const, topicId })),
  ]);
}

/** A reply became public: the topic's followers and the people mentioned hear about it. */
export async function replyPublished(tx: Tx, postId: string) {
  const [p] = await tx<{ topic_id: string; author_id: string | null; body: BodyDoc }[]>`
    select topic_id, author_id, body from mbs.forum_posts where id = ${postId}`;
  if (!p) return;
  await recount(tx, p.topic_id);
  const followers = await tx<{ profile_id: string }[]>`
    select profile_id from mbs.forum_subscriptions where topic_id = ${p.topic_id}`;
  const mentioned = await mentionIds(tx, p.body, p.author_id);
  await notify(tx, p.author_id, [
    ...followers.map((f) => ({
      profileId: f.profile_id,
      kind: "reply" as const,
      topicId: p.topic_id,
      postId,
    })),
    ...mentioned.map((id) => ({
      profileId: id,
      kind: "mention" as const,
      topicId: p.topic_id,
      postId,
    })),
  ]);
}

/** Counters and "last post" of a topic and its category, from the data. */
export async function recount(tx: Tx | Sql, topicId: string) {
  const [topic] = await tx<{ category_id: string }[]>`
    update mbs.forum_topics t set
      replies_count = (select count(*) from mbs.forum_posts p where p.topic_id = t.id and p.status = 'visible'),
      last_post_at = coalesce((select max(created_at) from mbs.forum_posts p
                                where p.topic_id = t.id and p.status = 'visible'), t.created_at),
      last_post_author_id = coalesce((select author_id from mbs.forum_posts p
                                       where p.topic_id = t.id and p.status = 'visible'
                                       order by created_at desc limit 1), t.author_id)
    where t.id = ${topicId}
    returning category_id`;
  if (topic) await recountCategory(tx, topic.category_id);
}

export async function recountCategory(tx: Tx | Sql, categoryId: string) {
  await tx`
    update mbs.forum_categories c set
      topics_count = (select count(*) from mbs.forum_topics t
                       where t.category_id = c.id and t.status in ('open', 'closed')),
      posts_count = (select count(*) from mbs.forum_topics t
                      where t.category_id = c.id and t.status in ('open', 'closed'))
        + (select count(*) from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
           where t.category_id = c.id and p.status = 'visible' and t.status in ('open', 'closed')),
      last_post_at = (select max(t.last_post_at) from mbs.forum_topics t
                       where t.category_id = c.id and t.status in ('open', 'closed'))
    where c.id = ${categoryId}`;
}

async function audit(
  tx: Tx | Sql,
  actor: ForumActor,
  action: string,
  entityId: string,
  after?: object,
) {
  await tx`
    insert into mbs.audit_log (actor, action, entity, entity_id, after)
    values (${`member:${actor.profileId}`}, ${action}, 'forum_topic', ${entityId},
      ${after ? tx.json(after as postgres.JSONValue) : null})`;
}

/** The generation whose years include `year` (null when none or ambiguous). */
async function generationFor(tx: Tx, modelId: string | null, year: number | null) {
  if (!modelId || !year) return null;
  const rows = await tx<{ id: string }[]>`
    select id from mbs.vehicle_generations
    where model_id = ${modelId} and year_start <= ${year} and (year_end is null or year_end >= ${year})`;
  return rows.length === 1 ? rows[0]!.id : null;
}

async function carFields(tx: Tx, input: TopicFormInput) {
  let modelId = input.modelId;
  if (modelId) {
    const [model] = await tx`select 1 from mbs.vehicle_models where id = ${modelId}`;
    if (!model) modelId = null;
  }
  return {
    model_id: modelId,
    generation_id: await generationFor(tx, modelId, input.year),
    year: input.year,
    engine: input.engine,
    km: input.km,
  };
}

function eventFields(input: TopicFormInput) {
  return input.kind === "event"
    ? { event_starts_at: parseLocalDateTime(input.eventStartsAt), event_place: input.eventPlace }
    : { event_starts_at: null, event_place: null };
}

// --- Topics -------------------------------------------------------------------------------

export async function createTopic(
  sql: Sql,
  actor: ForumActor,
  input: TopicFormInput,
  rawBody: unknown,
): Promise<{ id: string; number: number; path: string; pending: boolean }> {
  return sql.begin(async (tx) => {
    const gate = await memberGate(tx, actor, ForumError);
    const [category] = await tx<{ id: string; slug: string; staff_only: boolean }[]>`
      select id, slug, staff_only from mbs.forum_categories where id = ${input.categoryId} and active`;
    if (!category) throw new ForumError("Escolha uma área do fórum que exista.");
    if (gate.introArea && category.slug !== gate.introArea.slug) {
      throw new ForumError(introMessage(gate.introArea));
    }
    if (category.staff_only && !isForumStaff(actor.role)) {
      throw new ForumError("Só a equipe abre tópicos nesta área.");
    }
    const body = await prepareBody(tx, actor.profileId, rawBody);
    const held = await screen(tx, gate, body, input.title);
    const car = await carFields(tx, input);
    const event = eventFields(input);
    const [topic] = await tx<{ id: string; number: number; slug: string }[]>`
      insert into mbs.forum_topics ${tx({
        category_id: category.id,
        author_id: actor.profileId,
        last_post_author_id: actor.profileId,
        kind: input.kind,
        title: input.title,
        slug: slugify(input.title),
        body: tx.json(body.doc as unknown as postgres.JSONValue),
        body_text: body.text,
        status: held ? "pending" : "open",
        held_reason: held,
        ...car,
        ...event,
      })}
      returning id, number, slug`;
    const t = topic!;
    await follow(tx, actor.profileId, t.id);
    if (!held) await topicPublished(tx, t.id);
    return { id: t.id, number: t.number, path: topicPath(t), pending: Boolean(held) };
  });
}

interface TopicRow {
  id: string;
  number: number;
  slug: string;
  author_id: string | null;
  category_id: string;
  kind: TopicKind;
  status: "pending" | "open" | "closed" | "hidden";
  title: string;
  body: BodyDoc;
  solution_post_id: string | null;
}

/** A public topic; with `pendingFor`, also a pending one the actor may edit (author or team). */
async function loadTopic(
  tx: Tx,
  topicId: string,
  options: { lock?: boolean; pendingFor?: ForumActor } = {},
): Promise<TopicRow> {
  const [topic] = options.lock
    ? await tx<TopicRow[]>`
        select id, number, slug, author_id, category_id, kind, status, title, body, solution_post_id
        from mbs.forum_topics where id = ${topicId} for update`
    : await tx<TopicRow[]>`
        select id, number, slug, author_id, category_id, kind, status, title, body, solution_post_id
        from mbs.forum_topics where id = ${topicId}`;
  const pendingOk =
    topic?.status === "pending" &&
    options.pendingFor &&
    canEdit(options.pendingFor, topic.author_id);
  if (!topic || topic.status === "hidden" || (topic.status === "pending" && !pendingOk)) {
    throw new ForumError("Tópico não encontrado.");
  }
  return topic;
}

export async function editTopic(
  sql: Sql,
  actor: ForumActor,
  topicId: string,
  input: TopicFormInput,
  rawBody: unknown,
): Promise<{ path: string; pending: boolean }> {
  return sql.begin(async (tx) => {
    const gate = await memberGate(tx, actor, ForumError);
    const topic = await loadTopic(tx, topicId, { lock: true, pendingFor: actor });
    if (!canEdit(actor, topic.author_id)) throw new ForumError("Você não pode editar este tópico.");
    if (topic.status === "closed" && !isForumStaff(actor.role)) {
      throw new ForumError("Este tópico foi fechado pela equipe.");
    }
    // Moving between areas is a staff tool; the author keeps the same category.
    let categoryId = topic.category_id;
    if (input.categoryId !== topic.category_id && isForumStaff(actor.role)) {
      const [c] = await tx`select 1 from mbs.forum_categories where id = ${input.categoryId}`;
      if (c) categoryId = input.categoryId;
    }
    const body = await prepareBody(tx, topic.author_id ?? actor.profileId, rawBody, [topic.body]);
    // Editing a public text into a term under review sends it back to the team.
    const held = await screen(tx, { ...gate, review: false }, body, input.title);
    const status = topic.status === "pending" || held ? "pending" : topic.status;
    await tx`
      insert into mbs.forum_edits (topic_id, editor_id, title, body)
      values (${topic.id}, ${actor.profileId}, ${topic.title}, ${tx.json(topic.body as unknown as postgres.JSONValue)})`;
    const [updated] = await tx<{ slug: string; number: number }[]>`
      update mbs.forum_topics set ${tx({
        title: input.title,
        slug: slugify(input.title),
        kind: input.kind,
        category_id: categoryId,
        body: tx.json(body.doc as unknown as postgres.JSONValue),
        body_text: body.text,
        edited_at: new Date(),
        status,
        ...(status === "pending" && topic.status !== "pending" ? { held_reason: "term" } : {}),
        ...(await carFields(tx, input)),
        ...eventFields(input),
      })}
      where id = ${topic.id}
      returning slug, number`;
    if (categoryId !== topic.category_id || status !== topic.status) {
      await recountCategory(tx, topic.category_id);
      if (categoryId !== topic.category_id) {
        await recountCategory(tx, categoryId);
        await audit(tx, actor, "forum.topic.move", topic.id, { categoryId });
      }
    }
    if (topic.author_id !== actor.profileId) {
      await audit(tx, actor, "forum.topic.edit", topic.id);
    }
    if (status !== "pending") {
      await notify(
        tx,
        actor.profileId,
        body.mentioned.map((id) => ({
          profileId: id,
          kind: "mention" as const,
          topicId: topic.id,
        })),
      );
    }
    return { path: topicPath(updated!), pending: status === "pending" };
  });
}

// --- Replies ------------------------------------------------------------------------------

export async function createReply(
  sql: Sql,
  actor: ForumActor,
  topicId: string,
  rawBody: unknown,
  quotePostId: string | null = null,
): Promise<{ id: string; path: string; pending: boolean }> {
  return sql.begin(async (tx) => {
    const gate = await memberGate(tx, actor, ForumError);
    if (gate.introArea) throw new ForumError(introMessage(gate.introArea));
    const topic = await loadTopic(tx, topicId);
    if (topic.status === "closed" && !isForumStaff(actor.role)) {
      throw new ForumError("Este tópico foi fechado e não recebe mais respostas.");
    }
    let quote: string | null = null;
    if (quotePostId && /^[0-9a-f-]{36}$/.test(quotePostId)) {
      const [q] = await tx`
        select id from mbs.forum_posts where id = ${quotePostId} and topic_id = ${topic.id} and status = 'visible'`;
      quote = q ? quotePostId : null;
    }
    const body = await prepareBody(tx, actor.profileId, rawBody);
    const held = await screen(tx, gate, body);
    const [post] = await tx<{ id: string }[]>`
      insert into mbs.forum_posts (topic_id, author_id, body, body_text, quote_post_id, status, held_reason)
      values (${topic.id}, ${actor.profileId}, ${tx.json(body.doc as unknown as postgres.JSONValue)},
        ${body.text}, ${quote}, ${held ? "pending" : "visible"}, ${held})
      returning id`;
    const id = post!.id;
    if (!held) await replyPublished(tx, id);
    await follow(tx, actor.profileId, topic.id);
    return { id, path: `${topicPath(topic)}#post-${id}`, pending: Boolean(held) };
  });
}

interface PostRow {
  id: string;
  topic_id: string;
  author_id: string | null;
  body: BodyDoc;
  status: string;
}

/** A visible reply; with `pendingFor`, also a pending one the actor may edit. */
async function loadPost(tx: Tx, postId: string, pendingFor?: ForumActor): Promise<PostRow> {
  const [post] = await tx<PostRow[]>`
    select id, topic_id, author_id, body, status from mbs.forum_posts where id = ${postId} for update`;
  const ok =
    post?.status === "visible" ||
    (post?.status === "pending" && pendingFor && canEdit(pendingFor, post.author_id));
  if (!post || !ok) throw new ForumError("Resposta não encontrada.");
  return post;
}

export async function editReply(
  sql: Sql,
  actor: ForumActor,
  postId: string,
  rawBody: unknown,
): Promise<{ path: string; pending: boolean }> {
  return sql.begin(async (tx) => {
    const gate = await memberGate(tx, actor, ForumError);
    const post = await loadPost(tx, postId, actor);
    const topic = await loadTopic(tx, post.topic_id);
    if (!canEdit(actor, post.author_id))
      throw new ForumError("Você não pode editar esta resposta.");
    if (topic.status === "closed" && !isForumStaff(actor.role)) {
      throw new ForumError("Este tópico foi fechado pela equipe.");
    }
    const body = await prepareBody(tx, post.author_id ?? actor.profileId, rawBody, [post.body]);
    const held = await screen(tx, { ...gate, review: false }, body);
    const status = post.status === "pending" || held ? "pending" : "visible";
    await tx`
      insert into mbs.forum_edits (post_id, editor_id, body)
      values (${post.id}, ${actor.profileId}, ${tx.json(post.body as unknown as postgres.JSONValue)})`;
    await tx`
      update mbs.forum_posts set body = ${tx.json(body.doc as unknown as postgres.JSONValue)},
        body_text = ${body.text}, edited_at = now(), status = ${status},
        held_reason = ${status === "pending" && post.status !== "pending" ? "term" : null}
      where id = ${post.id} and status = ${post.status}`;
    if (post.status !== status) await recount(tx, topic.id);
    if (post.author_id !== actor.profileId) await audit(tx, actor, "forum.post.edit", post.id);
    if (status === "visible") {
      await notify(
        tx,
        actor.profileId,
        body.mentioned.map((p) => ({
          profileId: p,
          kind: "mention" as const,
          topicId: topic.id,
          postId: post.id,
        })),
      );
    }
    return { path: `${topicPath(topic)}#post-${post.id}`, pending: status === "pending" };
  });
}

/** The author (or the team) removes a reply; it stays in the database as "deleted" (history). */
export async function deleteReply(
  sql: Sql,
  actor: ForumActor,
  postId: string,
): Promise<{ path: string }> {
  return sql.begin(async (tx) => {
    const post = await loadPost(tx, postId, actor);
    const topic = await loadTopic(tx, post.topic_id, { lock: true });
    if (!canEdit(actor, post.author_id))
      throw new ForumError("Você não pode apagar esta resposta.");
    await tx`update mbs.forum_posts set status = 'deleted' where id = ${post.id}`;
    if (topic.solution_post_id === post.id) {
      await clearSolutionPoints(tx, post.id);
      await tx`update mbs.forum_topics set solution_post_id = null where id = ${topic.id}`;
    }
    await tx`delete from mbs.notifications where post_id = ${post.id}`;
    await recount(tx, topic.id);
    if (post.author_id !== actor.profileId) await audit(tx, actor, "forum.post.delete", post.id);
    return { path: topicPath(topic) };
  });
}

// --- Reactions and solution -----------------------------------------------------------------

/**
 * Adds or removes a reaction. Nobody reacts to their own text. "Útil" gives the
 * author a reputation point (D-94).
 */
export async function toggleReaction(
  sql: Sql,
  actor: ForumActor,
  target: { kind: "topic" | "post"; id: string },
  reaction: "like" | "useful",
): Promise<{ active: boolean }> {
  return sql.begin(async (tx) => {
    await memberGate(tx, actor, ForumError);
    const [row] =
      target.kind === "topic"
        ? await tx<{ author_id: string | null }[]>`
            select author_id from mbs.forum_topics where id = ${target.id} and status in ('open', 'closed')`
        : await tx<{ author_id: string | null }[]>`
            select p.author_id from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
            where p.id = ${target.id} and p.status = 'visible' and t.status in ('open', 'closed')`;
    if (!row) throw new ForumError("Não encontramos esse post.");
    if (row.author_id === actor.profileId)
      throw new ForumError("Você não pode reagir ao próprio post.");
    const removed = await tx`
      delete from mbs.forum_reactions
      where target_kind = ${target.kind} and target_id = ${target.id}
        and profile_id = ${actor.profileId} and kind = ${reaction}
      returning 1`;
    if (!removed.length) {
      await tx`
        insert into mbs.forum_reactions (target_kind, target_id, profile_id, kind)
        values (${target.kind}, ${target.id}, ${actor.profileId}, ${reaction})`;
    }
    if (reaction === "useful" && row.author_id) {
      if (removed.length) {
        await tx`
          delete from mbs.reputation_events
          where kind = 'useful' and target_kind = ${target.kind} and target_id = ${target.id}
            and actor_id = ${actor.profileId}`;
      } else {
        await tx`
          insert into mbs.reputation_events (profile_id, kind, points, target_kind, target_id, actor_id)
          values (${row.author_id}, 'useful', ${POINTS.useful}, ${target.kind}, ${target.id}, ${actor.profileId})
          on conflict do nothing`;
      }
      await recomputeReputation(tx, row.author_id);
    }
    return { active: !removed.length };
  });
}

/** Takes back the points of a solution (unmarked, deleted or hidden reply). */
export async function clearSolutionPoints(tx: Tx, postId: string) {
  const gone = await tx<{ profile_id: string }[]>`
    delete from mbs.reputation_events
    where kind = 'solution' and target_kind = 'post' and target_id = ${postId}
    returning profile_id`;
  for (const g of gone) await recomputeReputation(tx, g.profile_id);
}

/**
 * The author of a question (or the team) marks one reply as the solution, or
 * clears it. The reply's author earns the solution points (not for one's own reply).
 */
export async function setSolution(
  sql: Sql,
  actor: ForumActor,
  topicId: string,
  postId: string | null,
): Promise<{ path: string }> {
  return sql.begin(async (tx) => {
    await memberGate(tx, actor, ForumError);
    const topic = await loadTopic(tx, topicId, { lock: true });
    if (topic.kind !== "question") throw new ForumError("Só perguntas técnicas têm solução.");
    if (!canEdit(actor, topic.author_id)) {
      throw new ForumError("Só quem perguntou pode marcar a solução.");
    }
    let author: string | null = null;
    if (postId) {
      const [post] = await tx<{ author_id: string | null }[]>`
        select author_id from mbs.forum_posts
        where id = ${postId} and topic_id = ${topic.id} and status = 'visible'`;
      if (!post) throw new ForumError("Resposta não encontrada.");
      author = post.author_id;
    }
    if (topic.solution_post_id && topic.solution_post_id !== postId) {
      await clearSolutionPoints(tx, topic.solution_post_id);
    }
    await tx`update mbs.forum_topics set solution_post_id = ${postId} where id = ${topic.id}`;
    if (postId && author && postId !== topic.solution_post_id) {
      if (author !== topic.author_id) {
        await tx`
          insert into mbs.reputation_events (profile_id, kind, points, target_kind, target_id, actor_id)
          values (${author}, 'solution', ${POINTS.solution}, 'post', ${postId}, ${actor.profileId})
          on conflict do nothing`;
        await recomputeReputation(tx, author);
      }
      await notify(tx, actor.profileId, [
        { profileId: author, kind: "solution", topicId: topic.id, postId },
      ]);
    }
    return { path: postId ? `${topicPath(topic)}#post-${postId}` : topicPath(topic) };
  });
}

// --- Following ------------------------------------------------------------------------------

export async function setFollowing(
  sql: Sql,
  profileId: string,
  target: { topicId: string } | { categoryId: string },
  on: boolean,
) {
  if ("topicId" in target) {
    if (on) await follow(sql, profileId, target.topicId);
    else
      await sql`delete from mbs.forum_subscriptions where profile_id = ${profileId} and topic_id = ${target.topicId}`;
  } else if (on) {
    await sql`
      insert into mbs.forum_subscriptions (profile_id, category_id) values (${profileId}, ${target.categoryId})
      on conflict do nothing`;
  } else {
    await sql`delete from mbs.forum_subscriptions where profile_id = ${profileId} and category_id = ${target.categoryId}`;
  }
}

// --- Staff tools ----------------------------------------------------------------------------

export type StaffAction = "pin" | "unpin" | "close" | "open" | "hide" | { move: string };

/** Pin, close, move or hide a topic. Recorded in the audit log. */
export async function staffTopic(
  sql: Sql,
  actor: ForumActor,
  topicId: string,
  action: StaffAction,
): Promise<{ path: string }> {
  if (!isForumStaff(actor.role)) throw new ForumError("Só a equipe pode fazer isso.");
  return sql.begin(async (tx) => {
    const topic = await loadTopic(tx, topicId, { lock: true });
    if (typeof action === "object") {
      const [c] = await tx`select 1 from mbs.forum_categories where id = ${action.move} and active`;
      if (!c) throw new ForumError("Área não encontrada.");
      await tx`update mbs.forum_topics set category_id = ${action.move} where id = ${topic.id}`;
      await recountCategory(tx, topic.category_id);
      await recountCategory(tx, action.move);
      await audit(tx, actor, "forum.topic.move", topic.id, { categoryId: action.move });
      return { path: topicPath(topic) };
    }
    const set = {
      pin: { pinned: true },
      unpin: { pinned: false },
      close: { status: "closed" },
      open: { status: "open" },
      hide: { status: "hidden" },
    }[action];
    await tx`update mbs.forum_topics set ${tx(set)} where id = ${topic.id}`;
    if (action === "hide") {
      await tx`delete from mbs.notifications where topic_id = ${topic.id} and read_at is null`;
      await recountCategory(tx, topic.category_id);
    }
    await audit(tx, actor, `forum.topic.${action}`, topic.id);
    return { path: action === "hide" ? "/forum" : topicPath(topic) };
  });
}

/** Counts a page view (once per request; bots and the author are not filtered in Phase 5). */
export async function countView(sql: Sql, topicId: string) {
  await sql`update mbs.forum_topics set views_count = views_count + 1 where id = ${topicId}`;
}
