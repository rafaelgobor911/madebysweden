/**
 * read-releases: reads the releases mailbox and turns each new press release
 * into a `pending` row of mbs.press_releases (translation is another job).
 * Idempotent: an e-mail is processed once (Message-ID) and a release once
 * (original URL), however many times it arrives.
 */
import type postgres from "postgres";

import { runJob } from "@/lib/jobs/runner";

import type { Mailbox } from "./mailbox";
import { extractRelease, matchSource, readEmail } from "./parse";

type Sql = postgres.Sql | postgres.TransactionSql;

export interface SourceRow {
  id: string;
  fromPattern: string;
  subjectContains: string | null;
  active: boolean;
}

export type IngestOutcome = "known" | "ignored" | "release" | "duplicate" | "error";

export async function loadSources(sql: Sql): Promise<SourceRow[]> {
  return sql<SourceRow[]>`
    select id, from_pattern as "fromPattern", subject_contains as "subjectContains", active
    from mbs.release_sources where active order by created_at`;
}

/** Stores one raw e-mail. Returns what became of it. */
export async function ingestEmail(
  sql: Sql,
  raw: Buffer,
  sources: SourceRow[],
): Promise<{ outcome: IngestOutcome; messageId: string; releaseId?: string }> {
  const email = await readEmail(raw);
  const [known] = await sql`select 1 from mbs.inbound_emails where message_id = ${email.messageId}`;
  if (known) return { outcome: "known", messageId: email.messageId };

  const record = (
    status: Exclude<IngestOutcome, "known">,
    sourceId: string | null,
    error?: string,
  ) =>
    sql<{ id: string }[]>`
      insert into mbs.inbound_emails (message_id, from_address, subject, received_at, source_id, status, error)
      values (${email.messageId}, ${email.fromAddress || "desconhecido"}, ${email.subject.slice(0, 300)},
        ${email.date}, ${sourceId}, ${status}, ${error ?? null})
      returning id`;

  const source = matchSource(email, sources);
  if (!source) {
    await record("ignored", null);
    return { outcome: "ignored", messageId: email.messageId };
  }

  const release = extractRelease(email);
  if (!release) {
    await record("error", source.id, "O e-mail não tem texto de release para traduzir.");
    return { outcome: "error", messageId: email.messageId };
  }

  if (release.originalUrl) {
    const [dup] =
      await sql`select 1 from mbs.press_releases where original_url = ${release.originalUrl}`;
    if (dup) {
      await record("duplicate", source.id);
      return { outcome: "duplicate", messageId: email.messageId };
    }
  }

  const [inbound] = await record("release", source.id);
  const [row] = await sql<{ id: string }[]>`
    insert into mbs.press_releases (inbound_email_id, source_id, original_url, title, released_at, blocks, images)
    values (${inbound!.id}, ${source.id}, ${release.originalUrl}, ${release.title.slice(0, 300)},
      ${release.releasedAt}, ${sql.json(release.blocks as never)}, ${sql.json(release.images as never)})
    returning id`;
  return { outcome: "release", messageId: email.messageId, releaseId: row!.id };
}

export interface ReadReleasesDeps {
  openMailbox: () => Promise<Mailbox>;
  now?: Date;
  /** How far back to look (Message-IDs already seen are skipped). */
  lookbackDays?: number;
  /** New e-mails downloaded per run; the rest wait for the next one. */
  limit?: number;
}

export function readReleases(
  sql: postgres.Sql,
  deps: ReadReleasesDeps | null,
  options: { dryRun?: boolean } = {},
) {
  return runJob(sql, "read-releases", options, async ({ write }) => {
    if (!deps)
      return {
        skipped: "caixa de releases não configurada (RELEASES_MAIL_USER e RELEASES_MAIL_PASSWORD)",
      };
    const now = deps.now ?? new Date();
    const since = new Date(now.getTime() - (deps.lookbackDays ?? 14) * 86_400_000);
    const limit = deps.limit ?? 25;
    const sources = await loadSources(sql);
    const stats = { listed: 0, releases: 0, ignored: 0, duplicates: 0, errors: 0, deferred: 0 };

    const mailbox = await deps.openMailbox();
    try {
      const messages = await mailbox.list(since);
      stats.listed = messages.length;
      const ids = messages.map((m) => m.messageId).filter((id): id is string => !!id);
      const seen = new Set(
        ids.length
          ? (
              await sql<{ message_id: string }[]>`
                select message_id from mbs.inbound_emails where message_id in ${sql(ids)}`
            ).map((r) => r.message_id)
          : [],
      );
      const fresh = messages.filter((m) => !m.messageId || !seen.has(m.messageId));
      stats.deferred = Math.max(0, fresh.length - limit);

      for (const message of fresh.slice(0, limit)) {
        try {
          const raw = await mailbox.source(message.uid);
          const { outcome } = await write((tx) => ingestEmail(tx, raw, sources));
          if (outcome === "release") stats.releases++;
          else if (outcome === "ignored") stats.ignored++;
          else if (outcome === "duplicate") stats.duplicates++;
          else if (outcome === "error") stats.errors++;
        } catch (e) {
          stats.errors++;
          // Unreadable message: remember it (when it has an id) so it is not retried forever.
          if (message.messageId) {
            await write(
              (tx) => tx`
                insert into mbs.inbound_emails (message_id, from_address, status, error)
                values (${message.messageId}, 'desconhecido', 'error',
                  ${(e instanceof Error ? e.message : String(e)).slice(0, 500)})
                on conflict (message_id) do nothing`,
            );
          }
        }
      }
    } finally {
      await mailbox.close();
    }
    return stats;
  });
}
