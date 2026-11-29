/**
 * Panel side of the press release pipeline: lists, the review screen, discard
 * and retry, glossary and sources. Every write goes to the audit log.
 */
import type postgres from "postgres";

import type { TokenUsage } from "@/lib/ai/cost";
import type { ReleaseBlock, ReleaseImage } from "@/lib/releases/parse";
import type { Translation } from "@/lib/releases/translate";

import { deleteDraft } from "./posts";

type Sql = postgres.Sql;

export const RELEASE_STATUS_LABEL: Record<string, string> = {
  pending: "Aguardando tradução",
  translating: "Traduzindo",
  drafted: "Rascunho pronto",
  error: "Erro",
  discarded: "Descartado",
};

/** What the editor sees: a drafted release whose post went out says so. */
export function releaseLabel(r: { status: string; postStatus: string | null }): string {
  if (r.status === "drafted" && r.postStatus === "published") return "Publicado";
  if (r.status === "drafted" && r.postStatus === "scheduled") return "Agendado";
  return RELEASE_STATUS_LABEL[r.status] ?? r.status;
}

export const INBOUND_STATUS_LABEL: Record<string, string> = {
  release: "Virou release",
  ignored: "Ignorado (remetente desconhecido)",
  duplicate: "Repetido",
  error: "Erro",
};

async function audit(
  sql: Sql,
  actor: string,
  action: string,
  entity: string,
  id: string,
  after: unknown,
) {
  await sql`insert into mbs.audit_log (actor, action, entity, entity_id, after)
            values (${actor}, ${action}, ${entity}, ${id}, ${after === null ? null : sql.json(after as never)})`;
}

export interface ReleaseRow {
  id: string;
  title: string;
  status: string;
  sourceName: string | null;
  createdAt: Date;
  releasedAt: Date | null;
  attempts: number;
  error: string | null;
  costUsd: number | null;
  postId: string | null;
  postTitle: string | null;
  postStatus: string | null;
}

export async function listReleases(sql: Sql, limit = 100): Promise<ReleaseRow[]> {
  return sql<ReleaseRow[]>`
    select r.id, r.title, r.status, s.source_name as "sourceName", r.created_at as "createdAt",
      r.released_at as "releasedAt", r.attempts, r.error, r.cost_usd::float8 as "costUsd",
      r.post_id as "postId", p.title as "postTitle", p.status as "postStatus"
    from mbs.press_releases r
    left join mbs.release_sources s on s.id = r.source_id
    left join mbs.posts p on p.id = r.post_id
    order by r.created_at desc limit ${limit}`;
}

export async function releaseCostSummary(sql: Sql) {
  const [row] = await sql<{ month: number | null; translated: number }[]>`
    select sum(cost_usd)::float8 as month, count(*) filter (where translated_at is not null)::int as translated
    from mbs.press_releases where created_at > now() - interval '30 days'`;
  return { last30DaysUsd: row?.month ?? 0, translated30Days: row?.translated ?? 0 };
}

export interface ReleaseDetail extends ReleaseRow {
  originalUrl: string | null;
  blocks: ReleaseBlock[];
  images: ReleaseImage[];
  translation: Translation | null;
  model: string | null;
  usage: TokenUsage | null;
  translatedAt: Date | null;
  fromAddress: string | null;
  receivedAt: Date | null;
}

export async function getRelease(sql: Sql, id: string): Promise<ReleaseDetail | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [row] = await sql<ReleaseDetail[]>`
    select r.id, r.title, r.status, s.source_name as "sourceName", r.created_at as "createdAt",
      r.released_at as "releasedAt", r.attempts, r.error, r.cost_usd::float8 as "costUsd",
      r.post_id as "postId", p.title as "postTitle", p.status as "postStatus",
      r.original_url as "originalUrl", r.blocks, r.images, r.translation, r.model, r.usage,
      r.translated_at as "translatedAt", e.from_address as "fromAddress", e.received_at as "receivedAt"
    from mbs.press_releases r
    left join mbs.release_sources s on s.id = r.source_id
    left join mbs.posts p on p.id = r.post_id
    left join mbs.inbound_emails e on e.id = r.inbound_email_id
    where r.id = ${id}`;
  return row ?? null;
}

/** The release a post came from (to link the editor to the review screen). */
export async function releaseOfPost(sql: Sql, postId: string): Promise<string | null> {
  const [row] = await sql<
    { id: string }[]
  >`select id from mbs.press_releases where post_id = ${postId} limit 1`;
  return row?.id ?? null;
}

/**
 * Discards a release. Its draft goes too while it was never published; a post
 * that went live stays as it is (unpublish it in the editor).
 */
export async function discardRelease(sql: Sql, id: string, actor: string) {
  const [row] = await sql<{ post_id: string | null }[]>`
    update mbs.press_releases set status = 'discarded' where id = ${id} returning post_id`;
  if (!row) return;
  if (row.post_id) {
    const [post] = await sql`select status, published_at from mbs.posts where id = ${row.post_id}`;
    if (post && ["draft", "in_review"].includes(post.status) && !post.published_at) {
      await deleteDraft(sql, row.post_id, actor);
    }
  }
  await audit(sql, actor, "release.discard", "press_release", id, null);
}

/** Back to the queue: the next run translates it again (a new draft if the old one is gone). */
export async function requeueRelease(sql: Sql, id: string, actor: string) {
  await sql`update mbs.press_releases set status = 'pending', attempts = 0, error = null
            where id = ${id} and status in ('error', 'discarded', 'pending')`;
  await audit(sql, actor, "release.requeue", "press_release", id, null);
}

export interface JobRunRow {
  id: number;
  job: string;
  status: string;
  stats: Record<string, unknown>;
  error: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  dryRun: boolean;
}

export async function recentRuns(sql: Sql, limit = 20): Promise<JobRunRow[]> {
  return sql<JobRunRow[]>`
    select id, job, status, stats, error, started_at as "startedAt", finished_at as "finishedAt",
      dry_run as "dryRun"
    from mbs.job_runs where job in ('read-releases', 'translate-releases')
    order by started_at desc limit ${limit}`;
}

export interface InboundRow {
  id: string;
  fromAddress: string;
  subject: string;
  status: string;
  error: string | null;
  createdAt: Date;
}

export async function recentInbound(sql: Sql, limit = 20): Promise<InboundRow[]> {
  return sql<InboundRow[]>`
    select id, from_address as "fromAddress", subject, status, error, created_at as "createdAt"
    from mbs.inbound_emails order by created_at desc limit ${limit}`;
}

// --- Glossary ---------------------------------------------------------------------

export interface GlossaryRow {
  id: string;
  term: string;
  translation: string | null;
  note: string | null;
}

export async function listGlossary(sql: Sql): Promise<GlossaryRow[]> {
  return sql<
    GlossaryRow[]
  >`select id, term, translation, note from mbs.glossary_terms order by lower(term)`;
}

/** Returns false when the term already exists (another row). */
export async function saveTerm(
  sql: Sql,
  data: { id: string | null; term: string; translation: string | null; note: string | null },
  actor: string,
): Promise<boolean> {
  try {
    const [row] = data.id
      ? await sql<{ id: string }[]>`
          update mbs.glossary_terms set term = ${data.term}, translation = ${data.translation}, note = ${data.note}
          where id = ${data.id} returning id`
      : await sql<{ id: string }[]>`
          insert into mbs.glossary_terms (term, translation, note)
          values (${data.term}, ${data.translation}, ${data.note}) returning id`;
    if (row)
      await audit(
        sql,
        actor,
        data.id ? "glossary.update" : "glossary.create",
        "glossary",
        row.id,
        data,
      );
    return true;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return false;
    throw e;
  }
}

export async function deleteTerm(sql: Sql, id: string, actor: string) {
  const rows = await sql`delete from mbs.glossary_terms where id = ${id} returning id`;
  if (rows.length) await audit(sql, actor, "glossary.delete", "glossary", id, null);
}

// --- Sources ----------------------------------------------------------------------

export interface SourceAdminRow {
  id: string;
  name: string;
  fromPattern: string;
  subjectContains: string | null;
  sourceName: string;
  credit: string;
  active: boolean;
  releases: number;
}

export async function listSourcesAdmin(sql: Sql): Promise<SourceAdminRow[]> {
  return sql<SourceAdminRow[]>`
    select s.id, s.name, s.from_pattern as "fromPattern", s.subject_contains as "subjectContains",
      s.source_name as "sourceName", s.credit, s.active,
      (select count(*)::int from mbs.press_releases r where r.source_id = s.id) as releases
    from mbs.release_sources s order by s.created_at`;
}

export async function saveSource(
  sql: Sql,
  data: {
    id: string | null;
    name: string;
    fromPattern: string;
    subjectContains: string | null;
    sourceName: string;
    credit: string;
    active: boolean;
  },
  actor: string,
) {
  const [row] = data.id
    ? await sql<{ id: string }[]>`
        update mbs.release_sources set name = ${data.name}, from_pattern = ${data.fromPattern},
          subject_contains = ${data.subjectContains}, source_name = ${data.sourceName},
          credit = ${data.credit}, active = ${data.active}
        where id = ${data.id} returning id`
    : await sql<{ id: string }[]>`
        insert into mbs.release_sources (name, from_pattern, subject_contains, source_name, credit, active)
        values (${data.name}, ${data.fromPattern}, ${data.subjectContains}, ${data.sourceName},
          ${data.credit}, ${data.active})
        returning id`;
  if (row)
    await audit(
      sql,
      actor,
      data.id ? "source.update" : "source.create",
      "release_source",
      row.id,
      data,
    );
}
