import "server-only";

/**
 * Moderation (plan 4.6): reports, the queue of pending posts, actions on
 * content (approve, hide, restore) and on members (warning, suspension, ban),
 * and the blocked lists. Every action is recorded in the audit log and the
 * member hears about it (notification and e-mail).
 */
import type postgres from "postgres";

import { formatDate } from "@/lib/content/format";
import { partPath } from "@/lib/parts/rules";

import { excerpt } from "./body";
import { LEVELS } from "./levels";
import { topicPath } from "./paths";
import { type ForumActor, isForumStaff } from "./rules";
import {
  clearSolutionPoints,
  ForumError,
  notify,
  recount,
  recountCategory,
  replyPublished,
  topicPublished,
} from "./write";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

export type TargetKind = "topic" | "post" | "listing";
export interface Target {
  kind: TargetKind;
  id: string;
}

/** Who acts in the panel: their profile and the audit actor ("staff:e-mail"). */
export interface Moderator {
  profileId: string;
  actor: string;
}

export const REPORT_REASONS = {
  spam: "Spam ou propaganda",
  offensive: "Ofensa, assédio ou preconceito",
  illegal: "Conteúdo ilegal",
  personal_data: "Dados pessoais de alguém",
  off_topic: "Fora do assunto ou da área",
  other: "Outro motivo",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

/** Distinct members reporting the same post before it leaves the public until reviewed (D-96). */
export const AUTO_HOLD_REPORTS = 3;

export const HELD_LABEL: Record<string, string> = {
  first_post: "Primeiro post de membro novo",
  term: "Termo em revisão",
  reports: "Denunciado por vários membros",
};

async function audit(
  tx: Tx | Sql,
  actor: string,
  action: string,
  entity: string,
  id: string,
  after?: object,
) {
  await tx`
    insert into mbs.audit_log (actor, action, entity, entity_id, after)
    values (${actor}, ${action}, ${entity}, ${id}, ${after ? tx.json(after as postgres.JSONValue) : null})`;
}

interface ContentRow {
  kind: TargetKind;
  id: string;
  status: string;
  author_id: string | null;
  topic_id: string;
  topic_status: string;
  category_id: string;
  title: string;
  slug: string;
  number: number;
  solution_post_id: string | null;
}

async function loadContent(tx: Tx, target: Target): Promise<ContentRow> {
  const [row] =
    target.kind === "topic"
      ? await tx<ContentRow[]>`
          select 'topic' as kind, t.id, t.status, t.author_id, t.id as topic_id, t.status as topic_status,
            t.category_id, t.title, t.slug, t.number, t.solution_post_id
          from mbs.forum_topics t where t.id = ${target.id} for update`
      : await tx<ContentRow[]>`
          select 'post' as kind, p.id, p.status, p.author_id, t.id as topic_id, t.status as topic_status,
            t.category_id, t.title, t.slug, t.number, t.solution_post_id
          from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
          where p.id = ${target.id} for update of p`;
  if (!row) throw new ForumError("Post não encontrado.");
  return row;
}

const where = (c: ContentRow) =>
  c.kind === "topic" ? `o tópico "${c.title}"` : `uma resposta em "${c.title}"`;

// --- Parts ads (Phase 7): same queue, reports and decisions ---------------------------------------

interface ListingRow {
  id: string;
  number: number;
  slug: string;
  seller_id: string;
  status: string;
  title: string;
  held_reason: string | null;
  expires_at: Date;
}

async function loadListing(tx: Tx, id: string): Promise<ListingRow> {
  const [row] = await tx<ListingRow[]>`
    select id, number, slug, seller_id, status, title, held_reason, expires_at
    from mbs.part_listings where id = ${id} for update`;
  if (!row) throw new ForumError("Anúncio não encontrado.");
  return row;
}

/** Status an ad goes back to: active, or expired if its time ran out meanwhile. */
const backOnline = (l: ListingRow) => (l.expires_at.getTime() > Date.now() ? "active" : "expired");

// --- Reports ----------------------------------------------------------------------------------

/**
 * A member reports a topic, reply or profile. With AUTO_HOLD_REPORTS distinct
 * open reports, a post leaves the public until the team decides.
 */
export async function reportContent(
  sql: Sql,
  reporter: ForumActor,
  target: { kind: TargetKind | "profile"; id: string },
  reason: ReportReason,
  details: string | null,
): Promise<{ held: boolean }> {
  if (!(reason in REPORT_REASONS)) throw new ForumError("Escolha o motivo da denúncia.");
  return sql.begin(async (tx) => {
    let authorId: string | null;
    if (target.kind === "profile") {
      const [p] = await tx<{ id: string }[]>`select id from mbs.profiles where id = ${target.id}`;
      if (!p) throw new ForumError("Perfil não encontrado.");
      authorId = p.id;
    } else if (target.kind === "listing") {
      const l = await loadListing(tx, target.id);
      if (l.status !== "active") throw new ForumError("Esse anúncio não está mais no ar.");
      authorId = l.seller_id;
    } else {
      const c = await loadContent(tx, target as Target);
      const visible =
        (c.kind === "topic" ? c.status : c.status === "visible" ? c.topic_status : "hidden") ===
          "open" || c.topic_status === "closed";
      if (!visible || (c.kind === "post" && c.status !== "visible")) {
        throw new ForumError("Esse post não está mais no ar.");
      }
      authorId = c.author_id;
    }
    if (authorId === reporter.profileId)
      throw new ForumError("Você não pode denunciar a si mesmo.");
    const inserted = await tx`
      insert into mbs.reports (target_kind, target_id, reporter_id, reason, details)
      values (${target.kind}, ${target.id}, ${reporter.profileId}, ${reason}, ${details?.trim().slice(0, 1000) || null})
      on conflict do nothing
      returning id`;
    if (!inserted.length) throw new ForumError("Você já denunciou isso. A equipe vai olhar.");
    if (target.kind === "profile") return { held: false };

    const [{ n } = { n: 0 }] = await tx<{ n: number }[]>`
      select count(distinct reporter_id)::int as n from mbs.reports
      where target_kind = ${target.kind} and target_id = ${target.id} and status = 'open'`;
    if (n < AUTO_HOLD_REPORTS) return { held: false };
    const [author] = authorId
      ? await tx<{ role: string }[]>`select role from mbs.profiles where id = ${authorId}`
      : [];
    if (author && author.role !== "user") return { held: false };
    if (target.kind === "listing") {
      await tx`update mbs.part_listings set status = 'pending', held_reason = 'reports'
               where id = ${target.id} and status = 'active'`;
    } else if (target.kind === "topic") {
      await tx`update mbs.forum_topics set status = 'pending', held_reason = 'reports'
               where id = ${target.id} and status in ('open', 'closed')`;
      const c = await loadContent(tx, target as Target);
      await recountCategory(tx, c.category_id);
    } else {
      await tx`update mbs.forum_posts set status = 'pending', held_reason = 'reports'
               where id = ${target.id} and status = 'visible'`;
      const c = await loadContent(tx, target as Target);
      await recount(tx, c.topic_id);
    }
    await audit(tx, "system:reports", "moderation.auto_hold", target.kind, target.id, {
      reports: n,
    });
    return { held: true };
  });
}

// --- Queue and reports for the panel -----------------------------------------------------------

export interface QueueItem {
  kind: TargetKind;
  id: string;
  title: string;
  path: string;
  excerpt: string;
  author: { id: string; handle: string; since: Date } | null;
  heldReason: string | null;
  createdAt: Date;
  reports: number;
}

/** Posts waiting for the team, oldest first. */
export async function moderationQueue(sql: Sql): Promise<QueueItem[]> {
  const rows = await sql<
    {
      kind: TargetKind;
      id: string;
      title: string;
      slug: string;
      number: number;
      text: string;
      author_id: string | null;
      handle: string | null;
      since: Date | null;
      held_reason: string | null;
      created_at: Date;
      reports: number;
    }[]
  >`
    select * from (
      select 'topic' as kind, t.id, t.title, t.slug, t.number, t.body_text as text, t.author_id,
        a.handle, a.created_at as since, t.held_reason, t.created_at,
        (select count(*)::int from mbs.reports r where r.target_kind = 'topic' and r.target_id = t.id and r.status = 'open') as reports
      from mbs.forum_topics t left join mbs.profiles a on a.id = t.author_id
      where t.status = 'pending'
      union all
      select 'post', p.id, t.title, t.slug, t.number, p.body_text, p.author_id,
        a.handle, a.created_at, p.held_reason, p.created_at,
        (select count(*)::int from mbs.reports r where r.target_kind = 'post' and r.target_id = p.id and r.status = 'open')
      from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
      left join mbs.profiles a on a.id = p.author_id
      where p.status = 'pending' and t.status in ('open', 'closed')
      union all
      select 'listing', l.id, l.title, l.slug, l.number, l.description, l.seller_id,
        a.handle, a.created_at, l.held_reason, l.created_at,
        (select count(*)::int from mbs.reports r where r.target_kind = 'listing' and r.target_id = l.id and r.status = 'open')
      from mbs.part_listings l left join mbs.profiles a on a.id = l.seller_id
      where l.status = 'pending'
    ) q order by created_at
    limit 200`;
  return rows.map((r) => ({
    kind: r.kind,
    id: r.id,
    title: r.title,
    path:
      r.kind === "listing"
        ? partPath(r)
        : r.kind === "topic"
          ? topicPath(r)
          : `${topicPath(r)}#post-${r.id}`,
    excerpt: excerpt(r.text, 400),
    author: r.author_id ? { id: r.author_id, handle: r.handle!, since: r.since! } : null,
    heldReason: r.held_reason,
    createdAt: r.created_at,
    reports: r.reports,
  }));
}

export interface ReportGroup {
  kind: TargetKind | "profile";
  id: string;
  label: string;
  path: string;
  excerpt: string;
  status: string;
  author: { id: string; handle: string } | null;
  count: number;
  reasons: ReportReason[];
  details: string[];
  firstAt: Date;
}

/** Open reports grouped by what was reported. */
export async function openReports(sql: Sql): Promise<ReportGroup[]> {
  const rows = await sql<
    {
      target_kind: TargetKind | "profile";
      target_id: string;
      count: number;
      reasons: ReportReason[];
      details: (string | null)[];
      first_at: Date;
    }[]
  >`
    select target_kind, target_id, count(*)::int as count, array_agg(distinct reason) as reasons,
      coalesce(array_agg(details order by created_at desc) filter (where details is not null), '{}') as details,
      min(created_at) as first_at
    from mbs.reports where status = 'open'
    group by target_kind, target_id order by min(created_at) limit 200`;
  const out: ReportGroup[] = [];
  for (const r of rows) {
    const base = {
      kind: r.target_kind,
      id: r.target_id,
      count: r.count,
      reasons: r.reasons,
      details: r.details.filter((d): d is string => Boolean(d)).slice(0, 3),
      firstAt: r.first_at,
    };
    if (r.target_kind === "profile") {
      const [p] = await sql<
        { id: string; handle: string; display_name: string; bio: string | null }[]
      >`
        select id, handle, display_name, bio from mbs.profiles where id = ${r.target_id}`;
      if (!p) continue;
      out.push({
        ...base,
        label: `Perfil de ${p.handle}`,
        path: `/u/${p.handle}`,
        excerpt: excerpt(`${p.display_name}. ${p.bio ?? ""}`, 300),
        status: "profile",
        author: { id: p.id, handle: p.handle },
      });
      continue;
    }
    if (r.target_kind === "listing") {
      const [l] = await sql<
        {
          title: string;
          slug: string;
          number: number;
          description: string;
          status: string;
          seller_id: string;
          handle: string;
        }[]
      >`
        select l.title, l.slug, l.number, l.description, l.status, l.seller_id, a.handle
        from mbs.part_listings l join mbs.profiles a on a.id = l.seller_id where l.id = ${r.target_id}`;
      if (!l) continue;
      out.push({
        ...base,
        label: `Anúncio: ${l.title}`,
        path: partPath(l),
        excerpt: excerpt(l.description, 400),
        // the panel shows "hidden" for an ad the team took down
        status: l.status === "removed" ? "hidden" : l.status,
        author: { id: l.seller_id, handle: l.handle },
      });
      continue;
    }
    const [c] =
      r.target_kind === "topic"
        ? await sql<
            {
              title: string;
              slug: string;
              number: number;
              text: string;
              status: string;
              author_id: string | null;
              handle: string | null;
            }[]
          >`
            select t.title, t.slug, t.number, t.body_text as text, t.status, t.author_id, a.handle
            from mbs.forum_topics t left join mbs.profiles a on a.id = t.author_id where t.id = ${r.target_id}`
        : await sql<
            {
              title: string;
              slug: string;
              number: number;
              text: string;
              status: string;
              author_id: string | null;
              handle: string | null;
            }[]
          >`
            select t.title, t.slug, t.number, p.body_text as text, p.status, p.author_id, a.handle
            from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
            left join mbs.profiles a on a.id = p.author_id where p.id = ${r.target_id}`;
    if (!c) continue;
    out.push({
      ...base,
      label: r.target_kind === "topic" ? `Tópico: ${c.title}` : `Resposta em: ${c.title}`,
      path: r.target_kind === "topic" ? topicPath(c) : `${topicPath(c)}#post-${r.target_id}`,
      excerpt: excerpt(c.text, 400),
      status: c.status,
      author: c.author_id ? { id: c.author_id, handle: c.handle! } : null,
    });
  }
  return out;
}

async function closeReports(
  tx: Tx,
  mod: Moderator,
  target: { kind: string; id: string },
  status: "resolved" | "dismissed",
  resolution: string,
) {
  await tx`
    update mbs.reports set status = ${status}, resolved_by = ${mod.profileId}, resolved_at = now(),
      resolution = ${resolution}
    where target_kind = ${target.kind} and target_id = ${target.id} and status = 'open'`;
}

// --- Actions on content -----------------------------------------------------------------------

/** Lets a pending post through: public, counted, followers notified, author told. */
export async function approveContent(sql: Sql, mod: Moderator, target: Target) {
  if (target.kind === "listing") {
    return sql.begin(async (tx) => {
      const l = await loadListing(tx, target.id);
      if (l.status !== "pending")
        throw new ForumError("Esse anúncio não está aguardando aprovação.");
      await tx`update mbs.part_listings set status = ${backOnline(l)}, held_reason = null where id = ${l.id}`;
      await closeReports(tx, mod, target, "dismissed", "Aprovado pela equipe");
      await notify(tx, mod.profileId, [
        {
          profileId: l.seller_id,
          kind: "listing",
          topicId: null,
          message: `A equipe aprovou o seu anúncio "${l.title}". Ele já está no ar.`,
        },
      ]);
      await audit(tx, mod.actor, "moderation.approve", "listing", l.id);
    });
  }
  return sql.begin(async (tx) => {
    const c = await loadContent(tx, target);
    if (c.status !== "pending") throw new ForumError("Esse post não está aguardando aprovação.");
    if (target.kind === "topic") {
      await tx`update mbs.forum_topics set status = 'open', held_reason = null where id = ${c.id}`;
      await topicPublished(tx, c.id);
    } else {
      if (!["open", "closed"].includes(c.topic_status)) {
        throw new ForumError("O tópico desta resposta não está no ar.");
      }
      await tx`update mbs.forum_posts set status = 'visible', held_reason = null where id = ${c.id}`;
      await replyPublished(tx, c.id);
    }
    await closeReports(tx, mod, target, "dismissed", "Aprovado pela equipe");
    if (c.author_id) {
      await notify(tx, mod.profileId, [
        {
          profileId: c.author_id,
          kind: "approved",
          topicId: c.topic_id,
          postId: target.kind === "post" ? c.id : null,
        },
      ]);
    }
    await audit(tx, mod.actor, "moderation.approve", target.kind, c.id);
  });
}

/** Takes a post out of the public (rejecting a pending one too), with the reason for the author. */
export async function hideContent(sql: Sql, mod: Moderator, target: Target, reason: string) {
  const why = reason.trim().slice(0, 500) || "Fora das regras do fórum";
  if (target.kind === "listing") {
    return sql.begin(async (tx) => {
      const l = await loadListing(tx, target.id);
      if (l.status === "removed") return;
      await tx`update mbs.part_listings set status = 'removed' where id = ${l.id}`;
      await closeReports(tx, mod, target, "resolved", `Removido: ${why}`);
      await notify(tx, mod.profileId, [
        {
          profileId: l.seller_id,
          kind: "moderation",
          topicId: null,
          message: `A equipe ${l.status === "pending" ? "não aprovou" : "tirou do ar"} o seu anúncio "${l.title}". Motivo: ${why}`,
        },
      ]);
      await audit(tx, mod.actor, "moderation.hide", "listing", l.id, { reason: why });
    });
  }
  return sql.begin(async (tx) => {
    const c = await loadContent(tx, target);
    if (c.status === "hidden") return;
    if (target.kind === "topic") {
      await tx`update mbs.forum_topics set status = 'hidden' where id = ${c.id}`;
      await tx`delete from mbs.notifications where topic_id = ${c.id} and read_at is null and kind <> 'moderation'`;
      await recountCategory(tx, c.category_id);
    } else {
      await tx`update mbs.forum_posts set status = 'hidden' where id = ${c.id}`;
      if (c.solution_post_id === c.id) {
        await clearSolutionPoints(tx, c.id);
        await tx`update mbs.forum_topics set solution_post_id = null where id = ${c.topic_id}`;
      }
      await tx`delete from mbs.notifications where post_id = ${c.id} and read_at is null and kind <> 'moderation'`;
      await recount(tx, c.topic_id);
    }
    await closeReports(tx, mod, target, "resolved", `Ocultado: ${why}`);
    if (c.author_id) {
      await notify(tx, mod.profileId, [
        {
          profileId: c.author_id,
          kind: "moderation",
          topicId: c.topic_id,
          message: `A equipe ${c.status === "pending" ? "não aprovou" : "ocultou"} ${where(c)}. Motivo: ${why}`,
        },
      ]);
    }
    await audit(tx, mod.actor, "moderation.hide", target.kind, c.id, { reason: why });
  });
}

/** Brings back a hidden post. */
export async function restoreContent(sql: Sql, mod: Moderator, target: Target) {
  if (target.kind === "listing") {
    return sql.begin(async (tx) => {
      const l = await loadListing(tx, target.id);
      if (l.status !== "removed") throw new ForumError("Esse anúncio não foi removido.");
      await tx`update mbs.part_listings set status = ${backOnline(l)}, held_reason = null where id = ${l.id}`;
      await audit(tx, mod.actor, "moderation.restore", "listing", l.id);
    });
  }
  return sql.begin(async (tx) => {
    const c = await loadContent(tx, target);
    if (c.status !== "hidden") throw new ForumError("Esse post não está oculto.");
    if (target.kind === "topic") {
      await tx`update mbs.forum_topics set status = 'open', held_reason = null where id = ${c.id}`;
      await recountCategory(tx, c.category_id);
    } else {
      await tx`update mbs.forum_posts set status = 'visible', held_reason = null where id = ${c.id}`;
      await recount(tx, c.topic_id);
    }
    await audit(tx, mod.actor, "moderation.restore", target.kind, c.id);
  });
}

/** Closes the reports of something without acting on it. */
export async function dismissReports(
  sql: Sql,
  mod: Moderator,
  target: { kind: TargetKind | "profile"; id: string },
) {
  return sql.begin(async (tx) => {
    await closeReports(tx, mod, target, "dismissed", "Sem violação das regras");
    // A post or ad held by reports goes back to the public.
    if (target.kind === "listing") {
      const l = await loadListing(tx, target.id);
      if (l.status === "pending" && l.held_reason === "reports") {
        await tx`update mbs.part_listings set status = ${backOnline(l)}, held_reason = null where id = ${l.id}`;
      }
    } else if (target.kind !== "profile") {
      const c = await loadContent(tx, target as Target);
      if (c.status === "pending") {
        const [h] =
          target.kind === "topic"
            ? await tx`select held_reason from mbs.forum_topics where id = ${c.id}`
            : await tx`select held_reason from mbs.forum_posts where id = ${c.id}`;
        if (h?.held_reason === "reports") {
          if (target.kind === "topic") {
            await tx`update mbs.forum_topics set status = 'open', held_reason = null where id = ${c.id}`;
            await recountCategory(tx, c.category_id);
          } else {
            await tx`update mbs.forum_posts set status = 'visible', held_reason = null where id = ${c.id}`;
            await recount(tx, c.topic_id);
          }
        }
      }
    }
    await audit(tx, mod.actor, "moderation.dismiss", target.kind, target.id);
  });
}

// --- Members --------------------------------------------------------------------------------

export type SanctionKind = "warning" | "suspension" | "ban";

export const SANCTION_LABEL: Record<SanctionKind, string> = {
  warning: "Advertência",
  suspension: "Suspensão",
  ban: "Banimento",
};

/**
 * Warns, suspends (for some days) or bans a member. `hideAll` also takes all of
 * their posts out of the public (spam accounts). The team can't be sanctioned.
 */
export async function sanctionMember(
  sql: Sql,
  mod: Moderator,
  profileId: string,
  input: { kind: SanctionKind; reason: string; days?: number; hideAll?: boolean },
) {
  const reason = input.reason.trim();
  if (reason.length < 3) throw new ForumError("Escreva o motivo (ele vai para o membro).");
  return sql.begin(async (tx) => {
    const [member] = await tx<{ role: string; handle: string }[]>`
      select role, handle from mbs.profiles where id = ${profileId}`;
    if (!member) throw new ForumError("Membro não encontrado.");
    if (isForumStaff(member.role as ForumActor["role"]) || member.role === "admin") {
      throw new ForumError("Contas da equipe não recebem sanções: tire o papel antes.");
    }
    const days = Math.max(1, Math.min(365, Math.round(input.days ?? 7)));
    const endsAt = input.kind === "suspension" ? new Date(Date.now() + days * 86_400_000) : null;
    await tx`
      insert into mbs.member_sanctions (profile_id, kind, reason, ends_at, created_by)
      values (${profileId}, ${input.kind}, ${reason}, ${endsAt}, ${mod.profileId})`;
    let hidden = 0;
    if (input.hideAll) {
      const topics = await tx<{ id: string; category_id: string }[]>`
        update mbs.forum_topics set status = 'hidden'
        where author_id = ${profileId} and status <> 'hidden' returning id, category_id`;
      const posts = await tx<{ topic_id: string }[]>`
        update mbs.forum_posts set status = 'hidden'
        where author_id = ${profileId} and status in ('visible', 'pending') returning topic_id`;
      const listings = await tx`
        update mbs.part_listings set status = 'removed'
        where seller_id = ${profileId} and status in ('active', 'pending') returning id`;
      hidden = topics.length + posts.length + listings.length;
      for (const id of new Set(posts.map((p) => p.topic_id))) await recount(tx, id);
      for (const id of new Set(topics.map((t) => t.category_id))) await recountCategory(tx, id);
      await tx`
        update mbs.reports set status = 'resolved', resolved_by = ${mod.profileId}, resolved_at = now(),
          resolution = ${`Conta sancionada: ${SANCTION_LABEL[input.kind]}`}
        where status = 'open' and (
          (target_kind = 'profile' and target_id = ${profileId})
          or (target_kind = 'topic' and target_id in (select id from mbs.forum_topics where author_id = ${profileId}))
          or (target_kind = 'post' and target_id in (select id from mbs.forum_posts where author_id = ${profileId}))
          or (target_kind = 'listing' and target_id in (select id from mbs.part_listings where seller_id = ${profileId})))`;
    }
    const message =
      input.kind === "warning"
        ? `Advertência da equipe: ${reason}. Leia as regras do fórum para evitar novas sanções.`
        : input.kind === "suspension"
          ? `Sua conta foi suspensa até ${formatDate(endsAt!)}: ${reason}. Até lá, você pode ler, mas não publicar.`
          : `Sua conta foi banida do fórum: ${reason}.`;
    await notify(tx, mod.profileId, [{ profileId, kind: "moderation", topicId: null, message }]);
    await audit(tx, mod.actor, `moderation.${input.kind}`, "member", profileId, {
      reason,
      endsAt,
      hidden,
    });
  });
}

export async function revokeSanction(sql: Sql, mod: Moderator, sanctionId: number) {
  return sql.begin(async (tx) => {
    const [s] = await tx<{ profile_id: string; kind: SanctionKind }[]>`
      update mbs.member_sanctions set revoked_at = now(), revoked_by = ${mod.profileId}
      where id = ${sanctionId} and revoked_at is null returning profile_id, kind`;
    if (!s) throw new ForumError("Sanção não encontrada ou já revogada.");
    if (s.kind !== "warning") {
      await notify(tx, mod.profileId, [
        {
          profileId: s.profile_id,
          kind: "moderation",
          topicId: null,
          message: `A equipe revogou a ${SANCTION_LABEL[s.kind].toLowerCase()} da sua conta. Você já pode voltar a publicar.`,
        },
      ]);
    }
    await audit(tx, mod.actor, "moderation.revoke", "member", s.profile_id, { sanctionId });
  });
}

export interface MemberRecord {
  id: string;
  handle: string;
  name: string;
  role: string;
  reputation: number;
  createdAt: Date;
  topics: number;
  replies: number;
  pending: number;
  hidden: number;
  sanctions: {
    id: number;
    kind: SanctionKind;
    reason: string;
    endsAt: Date | null;
    createdAt: Date;
    revokedAt: Date | null;
    by: string | null;
  }[];
  reports: { reason: ReportReason; status: string; createdAt: Date; label: string }[];
}

/** What the team needs to decide about a member. */
export async function memberRecord(sql: Sql, handle: string): Promise<MemberRecord | null> {
  const [p] = await sql<
    {
      id: string;
      handle: string;
      display_name: string;
      role: string;
      reputation: number;
      created_at: Date;
    }[]
  >`select id, handle, display_name, role, reputation, created_at from mbs.profiles where handle = ${handle}`;
  if (!p) return null;
  const [[counts], sanctions, reports] = await Promise.all([
    sql<{ topics: number; replies: number; pending: number; hidden: number }[]>`
      select
        (select count(*)::int from mbs.forum_topics where author_id = ${p.id} and status in ('open', 'closed')) as topics,
        (select count(*)::int from mbs.forum_posts where author_id = ${p.id} and status = 'visible') as replies,
        (select count(*)::int from mbs.forum_topics where author_id = ${p.id} and status = 'pending')
          + (select count(*)::int from mbs.forum_posts where author_id = ${p.id} and status = 'pending') as pending,
        (select count(*)::int from mbs.forum_topics where author_id = ${p.id} and status = 'hidden')
          + (select count(*)::int from mbs.forum_posts where author_id = ${p.id} and status = 'hidden') as hidden`,
    sql<
      {
        id: number;
        kind: SanctionKind;
        reason: string;
        ends_at: Date | null;
        created_at: Date;
        revoked_at: Date | null;
        by: string | null;
      }[]
    >`
      select s.id, s.kind, s.reason, s.ends_at, s.created_at, s.revoked_at, b.handle as by
      from mbs.member_sanctions s left join mbs.profiles b on b.id = s.created_by
      where s.profile_id = ${p.id} order by s.created_at desc`,
    sql<
      {
        reason: ReportReason;
        status: string;
        created_at: Date;
        target_kind: string;
        title: string | null;
      }[]
    >`
      select r.reason, r.status, r.created_at, r.target_kind,
        coalesce(t.title, tp.title) as title
      from mbs.reports r
      left join mbs.forum_topics t on r.target_kind = 'topic' and t.id = r.target_id
      left join mbs.forum_posts fp on r.target_kind = 'post' and fp.id = r.target_id
      left join mbs.forum_topics tp on tp.id = fp.topic_id
      where (r.target_kind = 'profile' and r.target_id = ${p.id})
         or (r.target_kind = 'topic' and t.author_id = ${p.id})
         or (r.target_kind = 'post' and fp.author_id = ${p.id})
      order by r.created_at desc limit 50`,
  ]);
  return {
    id: p.id,
    handle: p.handle,
    name: p.display_name,
    role: p.role,
    reputation: p.reputation,
    createdAt: p.created_at,
    ...counts!,
    sanctions: sanctions.map((s) => ({
      id: Number(s.id),
      kind: s.kind,
      reason: s.reason,
      endsAt: s.ends_at,
      createdAt: s.created_at,
      revokedAt: s.revoked_at,
      by: s.by,
    })),
    reports: reports.map((r) => ({
      reason: r.reason,
      status: r.status,
      createdAt: r.created_at,
      label: r.target_kind === "profile" ? "Perfil" : (r.title ?? "Post removido"),
    })),
  };
}

export async function searchMembers(sql: Sql, q: string) {
  const term = `%${q.trim().toLowerCase().replace(/[%_]/g, "")}%`;
  return sql<
    {
      handle: string;
      display_name: string;
      reputation: number;
      created_at: Date;
      sanctioned: boolean;
    }[]
  >`
    select p.handle, p.display_name, p.reputation, p.created_at,
      exists (select 1 from mbs.member_sanctions s where s.profile_id = p.id and s.revoked_at is null
              and (s.kind = 'ban' or (s.kind = 'suspension' and s.ends_at > now()))) as sanctioned
    from mbs.profiles p
    where p.onboarded_at is not null and (lower(p.handle) like ${term} or lower(p.display_name) like ${term})
    order by p.created_at desc limit 30`;
}

/** Recent moderation decisions (audit log). */
export async function moderationHistory(sql: Sql, limit = 30) {
  return sql<
    {
      actor: string;
      action: string;
      entity: string;
      entity_id: string;
      after: unknown;
      created_at: Date;
    }[]
  >`
    select actor, action, entity, entity_id, after, created_at from mbs.audit_log
    where action like 'moderation.%' or action like 'forum.topic.%' or action like 'forum.post.%'
    order by created_at desc limit ${limit}`;
}

export async function pendingCount(sql: Sql) {
  const [row] = await sql<{ queue: number; reports: number }[]>`
    select (select count(*)::int from mbs.forum_topics where status = 'pending')
      + (select count(*)::int from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
         where p.status = 'pending' and t.status in ('open', 'closed'))
      + (select count(*)::int from mbs.part_listings where status = 'pending') as queue,
      (select count(distinct (target_kind, target_id))::int from mbs.reports where status = 'open') as reports`;
  return row ?? { queue: 0, reports: 0 };
}

// --- Blocked lists and the new-member setting -------------------------------------------------

export async function blockedLists(sql: Sql) {
  const [terms, domains] = await Promise.all([
    sql<{ id: number; term: string; action: "review" | "block" }[]>`
      select id, term, action from mbs.blocked_terms order by term`,
    sql<{ id: number; domain: string; note: string | null }[]>`
      select id, domain, note from mbs.blocked_domains order by domain`,
  ]);
  return { terms, domains };
}

export async function addBlockedTerm(
  sql: Sql,
  mod: Moderator,
  term: string,
  action: "review" | "block",
) {
  const value = term.trim().toLowerCase().slice(0, 80);
  if (value.length < 2) throw new ForumError("O termo precisa de pelo menos 2 caracteres.");
  await sql`insert into mbs.blocked_terms (term, action) values (${value}, ${action})
            on conflict (term) do update set action = excluded.action`;
  await audit(sql, mod.actor, "moderation.term.add", "blocked_term", value, { action });
}

export async function removeBlockedTerm(sql: Sql, mod: Moderator, id: number) {
  const [row] = await sql<
    { term: string }[]
  >`delete from mbs.blocked_terms where id = ${id} returning term`;
  if (row) await audit(sql, mod.actor, "moderation.term.remove", "blocked_term", row.term);
}

export async function addBlockedDomain(
  sql: Sql,
  mod: Moderator,
  domain: string,
  note: string | null,
) {
  const value = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/[/?#].*$/, "");
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(value)) {
    throw new ForumError("Digite um domínio como exemplo.com.");
  }
  await sql`insert into mbs.blocked_domains (domain, note) values (${value}, ${note?.trim().slice(0, 200) || null})
            on conflict (domain) do update set note = excluded.note`;
  await audit(sql, mod.actor, "moderation.domain.add", "blocked_domain", value);
}

export async function removeBlockedDomain(sql: Sql, mod: Moderator, id: number) {
  const [row] = await sql<
    { domain: string }[]
  >`delete from mbs.blocked_domains where id = ${id} returning domain`;
  if (row) await audit(sql, mod.actor, "moderation.domain.remove", "blocked_domain", row.domain);
}

export async function setReviewFirstPosts(sql: Sql, mod: Moderator, n: number) {
  const value = Math.max(0, Math.min(10, Math.round(n)));
  await sql`
    insert into mbs.app_settings (key, value, updated_at) values ('forum_review_first_posts', ${sql.json(value)}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  await audit(sql, mod.actor, "moderation.settings", "app_settings", "forum_review_first_posts", {
    value,
  });
}

/** Parts classifieds: days an ad stays up and the level needed to sell. */
export async function setPartSettings(
  sql: Sql,
  mod: Moderator,
  input: { days: number; minLevel: number },
) {
  const days = Math.max(7, Math.min(180, Math.round(input.days) || 60));
  const minLevel = Math.max(0, Math.min(LEVELS.length - 1, Math.round(input.minLevel) || 0));
  for (const [key, value] of [
    ["parts_days", days],
    ["parts_min_level", minLevel],
  ] as const) {
    await sql`
      insert into mbs.app_settings (key, value, updated_at) values (${key}, ${sql.json(value)}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
  }
  await audit(sql, mod.actor, "moderation.settings", "app_settings", "parts", { days, minLevel });
}

/** Area where new members must introduce themselves first ('' = anywhere, D-100). */
export async function setFirstPostArea(sql: Sql, mod: Moderator, slug: string) {
  const value = /^[a-z0-9-]*$/.test(slug) ? slug : "";
  if (value) {
    const [c] = await sql`select 1 from mbs.forum_categories where slug = ${value} and active`;
    if (!c) throw new ForumError("Área não encontrada.");
  }
  await sql`
    insert into mbs.app_settings (key, value, updated_at) values ('forum_first_post_area', ${sql.json(value)}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  await audit(sql, mod.actor, "moderation.settings", "app_settings", "forum_first_post_area", {
    value,
  });
}
