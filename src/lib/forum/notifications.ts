import "server-only";

/**
 * The notification center (/conta/notificacoes) and its e-mails: instant for
 * replies, mentions, solutions and approvals (preference "replies"), or a daily
 * digest of everything in followed topics and areas (preference "daily
 * digest"). Notices of the team (moderation) always go out by e-mail.
 */
import type postgres from "postgres";

import type { EmailMessage } from "@/lib/email/send";
import { forumNotificationsEmail, type NotificationLine } from "@/lib/email/templates";
import { runJob } from "@/lib/jobs/runner";

import { excerpt } from "./body";
import { topicPath } from "./paths";

type Sql = postgres.Sql;

export type NotificationKind =
  "reply" | "mention" | "solution" | "new_topic" | "approved" | "moderation" | "listing";

export interface NotificationItem {
  id: number;
  kind: NotificationKind;
  actor: string | null;
  topicTitle: string;
  path: string;
  excerpt: string;
  read: boolean;
  createdAt: Date;
}

export const NOTIFICATION_LEAD: Record<NotificationKind, (actor: string) => string> = {
  reply: (a) => `${a} respondeu em`,
  mention: (a) => `${a} mencionou você em`,
  solution: (a) => `${a} marcou a sua resposta como solução em`,
  new_topic: (a) => `${a} abriu um tópico:`,
  approved: () => "A equipe aprovou o seu post em",
  moderation: () => "Aviso da equipe do fórum",
  listing: () => "Classificados",
};

const SELECT = (sql: Sql) => sql`
  select n.id, n.kind, n.read_at, n.created_at, n.message, a.handle as actor,
    t.title, t.slug, t.number, t.status as topic_status, n.post_id,
    coalesce(p.body_text, t.body_text) as text
  from mbs.notifications n
  left join mbs.forum_topics t on t.id = n.topic_id
  left join mbs.forum_posts p on p.id = n.post_id and p.status = 'visible'
  left join mbs.profiles a on a.id = n.actor_id`;

/** Notices about public topics; the team's and the classifieds' notices always. */
const VISIBLE = (sql: Sql) =>
  sql`(n.kind in ('moderation', 'listing') or t.status in ('open', 'closed'))`;

type Row = {
  id: number;
  kind: NotificationKind;
  read_at: Date | null;
  created_at: Date;
  message: string | null;
  actor: string | null;
  title: string | null;
  slug: string | null;
  number: number | null;
  topic_status: string | null;
  post_id: string | null;
  text: string | null;
};

const toItem = (r: Row): NotificationItem => {
  const publicTopic =
    r.number !== null && (r.topic_status === "open" || r.topic_status === "closed");
  return {
    id: Number(r.id),
    kind: r.kind,
    actor: r.actor,
    topicTitle: r.kind === "moderation" || r.kind === "listing" ? "" : (r.title ?? ""),
    path:
      r.kind === "listing"
        ? "/conta/anuncios"
        : publicTopic
          ? `${topicPath({ slug: r.slug ?? "", number: r.number! })}${r.post_id ? `#post-${r.post_id}` : ""}`
          : "/regras-do-forum",
    excerpt:
      r.kind === "moderation" || r.kind === "listing"
        ? (r.message ?? "")
        : excerpt(r.text ?? "", 140),
    read: r.read_at !== null,
    createdAt: r.created_at,
  };
};

export async function listNotifications(sql: Sql, profileId: string, limit = 50) {
  const rows = await sql<Row[]>`
    ${SELECT(sql)} where n.profile_id = ${profileId} and ${VISIBLE(sql)}
    order by n.created_at desc limit ${limit}`;
  return rows.map(toItem);
}

export async function unreadCount(sql: Sql, profileId: string): Promise<number> {
  const [row] = await sql<{ n: number }[]>`
    select count(*)::int as n from mbs.notifications n
    left join mbs.forum_topics t on t.id = n.topic_id
    where n.profile_id = ${profileId} and n.read_at is null and ${VISIBLE(sql)}`;
  return row?.n ?? 0;
}

/** Marks some (or all) of a member's notifications as read. */
export async function markRead(sql: Sql, profileId: string, ids: number[] | "all") {
  if (ids === "all") {
    await sql`update mbs.notifications set read_at = now() where profile_id = ${profileId} and read_at is null`;
  } else if (ids.length) {
    await sql`update mbs.notifications set read_at = now()
              where profile_id = ${profileId} and id in ${sql(ids)} and read_at is null`;
  }
}

/** Opening a topic marks its notifications as read. */
export async function markTopicRead(sql: Sql, profileId: string, topicId: string) {
  await sql`update mbs.notifications set read_at = now()
            where profile_id = ${profileId} and topic_id = ${topicId} and read_at is null`;
}

// --- E-mails --------------------------------------------------------------------------------

export interface NotificationMailDeps {
  send: (sql: Sql | postgres.TransactionSql, message: EmailMessage) => Promise<boolean>;
  siteUrl: string;
  now?: () => Date;
}

/** Brasília hour (UTC−3, no daylight saving). */
const brasiliaHour = (d: Date) => (d.getUTCHours() + 21) % 24;
export const DIGEST_HOUR = 8;
const MAX_ITEMS = 20;

export function sendNotifications(
  sql: Sql,
  deps: NotificationMailDeps,
  options: { dryRun?: boolean } = {},
) {
  return runJob(sql, "send-notifications", options, async ({ write }) => {
    const now = deps.now?.() ?? new Date();
    const url = (path: string) => `${deps.siteUrl}${path}`;
    const inboxUrl = url("/conta/notificacoes");
    const preferencesUrl = url("/conta/preferencias");
    let instant = 0;
    let digests = 0;

    const line = (r: Row): NotificationLine => {
      const item = toItem(r);
      return {
        lead: NOTIFICATION_LEAD[item.kind](item.actor ?? "Alguém"),
        title: item.topicTitle,
        url: url(item.path),
        excerpt: item.excerpt,
      };
    };

    // Instant: replies, mentions, solutions and approvals (preference "replies") and the
    // team's notices (always), not yet read nor e-mailed (last 2 days).
    const pending = await sql<Row[]>`
      ${SELECT(sql)}
      join mbs.profiles m on m.id = n.profile_id
      left join mbs.email_preferences e on e.profile_id = n.profile_id
      where ((n.kind in ('reply', 'mention', 'solution', 'approved') and e.replies)
             or n.kind in ('moderation', 'listing'))
        and ${VISIBLE(sql)}
        and n.emailed_at is null and n.digested_at is null
        and n.read_at is null and n.created_at > ${now}::timestamptz - interval '2 days'
        and m.email is not null
      order by n.created_at`;
    const byProfile = groupBy(await withRecipient(sql, pending), (r) => r.profile_id);
    for (const rows of byProfile.values()) {
      const first = rows[0]!;
      const message = forumNotificationsEmail(
        first.email,
        first.name,
        rows.slice(0, MAX_ITEMS).map(line),
        {
          digest: false,
          inboxUrl,
          preferencesUrl,
        },
      );
      await write(async (tx) => {
        await deps.send(tx, message);
        await tx`update mbs.notifications set emailed_at = now() where id in ${tx(rows.map((r) => r.id))}`;
      });
      instant++;
    }

    // Daily digest, from 8h (Brasília), at most once every 20 hours per member.
    if (brasiliaHour(now) >= DIGEST_HOUR) {
      const rows = await sql<Row[]>`
        ${SELECT(sql)}
        join mbs.email_preferences e on e.profile_id = n.profile_id and e.daily_digest
        join mbs.profiles m on m.id = n.profile_id and m.email is not null
        where n.digested_at is null and n.emailed_at is null and n.read_at is null
          and n.kind not in ('moderation', 'listing') and ${VISIBLE(sql)}
          and n.created_at > ${now}::timestamptz - interval '36 hours'
          and not exists (select 1 from mbs.email_outbox o where o.to_address = m.email
                          and o.kind = 'forum-digest' and o.created_at > ${now}::timestamptz - interval '20 hours')
        order by n.created_at`;
      const grouped = groupBy(await withRecipient(sql, rows), (r) => r.profile_id);
      for (const list of grouped.values()) {
        const first = list[0]!;
        const message = forumNotificationsEmail(
          first.email,
          first.name,
          list.slice(0, MAX_ITEMS).map(line),
          {
            digest: true,
            inboxUrl,
            preferencesUrl,
          },
        );
        await write(async (tx) => {
          await deps.send(tx, message);
          await tx`update mbs.notifications set digested_at = now() where id in ${tx(list.map((r) => r.id))}`;
        });
        digests++;
      }
    }
    return { instant, digests };
  });
}

function groupBy<T>(rows: T[], key: (r: T) => string) {
  const map = new Map<string, T[]>();
  for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r]);
  return map;
}

/** Adds the recipient (profile e-mail and name) to notification rows. */
async function withRecipient(sql: Sql, rows: Row[]) {
  if (!rows.length) return [];
  const people = await sql<{ id: number; profile_id: string; email: string; name: string }[]>`
    select n.id, n.profile_id, m.email, m.display_name as name
    from mbs.notifications n join mbs.profiles m on m.id = n.profile_id
    where n.id in ${sql(rows.map((r) => r.id))}`;
  const byId = new Map(people.map((p) => [Number(p.id), p]));
  return rows.map((r) => ({ ...r, ...byId.get(Number(r.id))! })).filter((r) => r.email);
}
