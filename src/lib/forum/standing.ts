/**
 * Where a member stands in the forum: sanctions in force, reputation, level,
 * and whether their posts still wait for the team (new member). Shared by the
 * writes, the pages and the panel.
 */
import type postgres from "postgres";

import { formatDate } from "@/lib/content/format";

import { type Level, levelFor, type Permissions, permissionsFor } from "./levels";
import { type ForumActor, isForumStaff } from "./rules";

type Sql = postgres.Sql | postgres.TransactionSql;

export interface Sanction {
  kind: "suspension" | "ban";
  endsAt: Date | null;
}

/** A ban, or a suspension that has not ended (the strongest one). */
export async function activeSanction(sql: Sql, profileId: string): Promise<Sanction | null> {
  const [row] = await sql<{ kind: "suspension" | "ban"; ends_at: Date | null }[]>`
    select kind, ends_at from mbs.member_sanctions
    where profile_id = ${profileId} and revoked_at is null
      and (kind = 'ban' or (kind = 'suspension' and ends_at > now()))
    order by (kind = 'ban') desc, ends_at desc
    limit 1`;
  return row ? { kind: row.kind, endsAt: row.ends_at } : null;
}

export const sanctionMessage = (s: Sanction) =>
  s.kind === "ban"
    ? "Sua conta foi banida do fórum. Se achar que foi um engano, fale com a equipe."
    : `Sua conta está suspensa até ${formatDate(s.endsAt!)}. Até lá, você pode ler, mas não publicar.`;

/** How many first posts wait for the team (panel setting, D-93). */
export async function reviewFirstPosts(sql: Sql): Promise<number> {
  const [row] = await sql<{ value: unknown }[]>`
    select value from mbs.app_settings where key = 'forum_review_first_posts'`;
  const n = Number(row?.value ?? 1);
  return Number.isFinite(n) ? Math.max(0, Math.min(10, Math.round(n))) : 1;
}

/**
 * Area where a new member's posts must start (their introduction, D-100), or
 * null when new members may post anywhere. Panel setting.
 */
export async function firstPostArea(sql: Sql): Promise<{ slug: string; name: string } | null> {
  const [row] = await sql<{ slug: string; name: string }[]>`
    select c.slug, c.name from mbs.app_settings s
    join mbs.forum_categories c on c.slug = s.value #>> '{}' and c.active
    where s.key = 'forum_first_post_area'`;
  return row ?? null;
}

/** Topics and replies of the member that the team has let through. */
export async function approvedPosts(sql: Sql, profileId: string): Promise<number> {
  const [row] = await sql<{ n: number }[]>`
    select (select count(*) from mbs.forum_topics where author_id = ${profileId} and status in ('open', 'closed'))
      + (select count(*) from mbs.forum_posts where author_id = ${profileId} and status in ('visible', 'deleted'))
      as n`;
  return Number(row?.n ?? 0);
}

export interface Gate {
  staff: boolean;
  reputation: number;
  level: Level;
  permissions: Permissions;
  /** the next post waits for the team (new member) */
  review: boolean;
  /** no approved post yet (the anti-robot check applies) */
  firstPost: boolean;
  /** while new, the member may only open a topic in this area (their introduction) */
  introArea: { slug: string; name: string } | null;
}

/** Everything a write needs to know about its author. Throws the sanction message. */
export async function memberGate(
  sql: Sql,
  actor: ForumActor,
  ErrorClass: new (message: string) => Error,
): Promise<Gate> {
  const staff = isForumStaff(actor.role);
  const sanction = staff ? null : await activeSanction(sql, actor.profileId);
  if (sanction) throw new ErrorClass(sanctionMessage(sanction));
  const [[profile], approved, review, area] = await Promise.all([
    sql<
      { reputation: number }[]
    >`select reputation from mbs.profiles where id = ${actor.profileId}`,
    approvedPosts(sql, actor.profileId),
    reviewFirstPosts(sql),
    firstPostArea(sql),
  ]);
  const reputation = profile?.reputation ?? 0;
  const level = levelFor(reputation);
  const isNew = !staff && approved < review;
  return {
    staff,
    reputation,
    level,
    permissions: permissionsFor(level.level, staff),
    review: isNew,
    firstPost: !staff && approved === 0,
    introArea: isNew ? area : null,
  };
}

/** Sum of the member's reputation events. */
export async function recomputeReputation(sql: Sql, profileId: string | null) {
  if (!profileId) return;
  await sql`
    update mbs.profiles set reputation = coalesce(
      (select sum(points) from mbs.reputation_events where profile_id = ${profileId}), 0)
    where id = ${profileId}`;
}

/** What a new member reads when they try to post outside their introduction. */
export const introMessage = (area: { name: string }) =>
  `Antes de participar, apresente-se na área ${area.name}: conte quem você é e qual é o seu Volvo. Assim que a equipe aprovar, o fórum fica liberado para você.`;
