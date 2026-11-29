/**
 * translate-releases: takes pending press releases, translates them with Claude
 * and leaves each one as a draft post for review. Never publishes (rule 4).
 * A failed release is retried in later runs (up to MAX_ATTEMPTS); a run killed
 * midway leaves its release "translating", which is taken again after a while.
 */
import type postgres from "postgres";

import type { StructuredResult } from "@/lib/ai/claude";
import { estimateCostUsd, type TokenUsage } from "@/lib/ai/cost";
import { runJob } from "@/lib/jobs/runner";

import { createReleaseDraft, type DraftDeps, releasesAuthor } from "./draft";
import type { ReleaseBlock, ReleaseImage } from "./parse";
import type { Glossary, ReleaseInput, SiteTaxonomy, Translation } from "./translate";

type Sql = postgres.Sql;

export const MAX_ATTEMPTS = 3;

export type Translator = (
  release: ReleaseInput,
  context: { glossary: Glossary[]; taxonomy: SiteTaxonomy },
) => Promise<StructuredResult<Translation>>;

export interface DraftNotice {
  releaseId: string;
  title: string;
  originalTitle: string;
}

export interface TranslateDeps extends DraftDeps {
  /** null when ANTHROPIC_API_KEY is missing: the job reports it and leaves the queue alone. */
  translate: Translator | null;
  /** Sends the "new drafts" e-mail; null when the mailbox is not configured. */
  notify: ((drafts: DraftNotice[]) => Promise<void>) | null;
  /** Releases per run (each takes up to a minute). */
  limit?: number;
  /** Translations per 24 hours, whatever arrives (a cost guard). */
  dailyLimit?: number;
  /** The configured model, to price a failed attempt. */
  model?: string;
  /** "Traduzir agora" in the panel: only this release, whatever its wait. */
  releaseId?: string;
}

export async function loadContext(sql: Sql) {
  const [glossary, categories, tags, models] = await Promise.all([
    sql<Glossary[]>`select term, translation, note from mbs.glossary_terms order by lower(term)`,
    sql<
      SiteTaxonomy["categories"]
    >`select slug, name from mbs.categories order by sort_order, name`,
    sql<SiteTaxonomy["tags"]>`select slug, name from mbs.tags order by name`,
    sql<SiteTaxonomy["models"]>`
      select id, name from mbs.vehicle_models where brazil and parent_id is null order by sort_order`,
  ]);
  return { glossary, taxonomy: { categories, tags, models } };
}

interface QueuedRelease {
  id: string;
  title: string;
  originalUrl: string | null;
  releasedAt: Date | null;
  blocks: ReleaseBlock[];
  images: ReleaseImage[];
  attempts: number;
  sourceName: string | null;
  credit: string | null;
}

/** Takes up to `limit` releases for this run (pending, retryable or abandoned). */
async function claim(sql: Sql, limit: number, only?: string): Promise<QueuedRelease[]> {
  const eligible = only
    ? sql`id = ${only} and status in ('pending', 'error')`
    : sql`status = 'pending'
         or (status = 'error' and attempts < ${MAX_ATTEMPTS} and updated_at < now() - interval '30 minutes')
         or (status = 'translating' and updated_at < now() - interval '15 minutes')`;
  return sql<QueuedRelease[]>`
    with picked as (
      select id from mbs.press_releases
      where ${eligible}
      order by created_at
      limit ${limit}
      for update skip locked
    )
    update mbs.press_releases r set status = 'translating', attempts = r.attempts + 1
    from picked where r.id = picked.id
    returning r.id, r.title, r.original_url as "originalUrl", r.released_at as "releasedAt", r.blocks,
      r.images, r.attempts,
      (select source_name from mbs.release_sources s where s.id = r.source_id) as "sourceName",
      (select credit from mbs.release_sources s where s.id = r.source_id) as "credit"`;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 1000);

export function translateReleases(
  sql: Sql,
  deps: TranslateDeps,
  options: { dryRun?: boolean } = {},
) {
  return runJob(sql, "translate-releases", { ...options, lockSeconds: 600 }, async ({ dryRun }) => {
    const [{ queued } = { queued: 0 }] = await sql<{ queued: number }[]>`
      select count(*)::int as queued from mbs.press_releases
      where status = 'pending' or (status = 'error' and attempts < ${MAX_ATTEMPTS})`;
    if (!deps.translate) {
      return { queued, translated: 0, skipped: "ANTHROPIC_API_KEY não configurada" };
    }
    const [{ recent } = { recent: 0 }] = await sql<{ recent: number }[]>`
      select count(*)::int as recent from mbs.press_releases
      where translated_at > now() - interval '24 hours'`;
    const room = Math.max(0, (deps.dailyLimit ?? 30) - recent);
    if (room === 0)
      return { queued, translated: 0, skipped: "limite diário de traduções atingido" };
    // A dry run costs nothing: it only says what would be translated.
    if (dryRun) return { queued, wouldTranslate: Math.min(queued, deps.limit ?? 2, room) };

    const releases = await claim(sql, Math.min(deps.limit ?? 2, room), deps.releaseId);
    const context = await loadContext(sql);
    const drafted: DraftNotice[] = [];
    let errors = 0;
    let costUsd = 0;

    for (const release of releases) {
      let usage: TokenUsage | null = null;
      let model: string | null = deps.model ?? null;
      try {
        const sourceName = release.sourceName ?? "Volvo Cars";
        const author = await releasesAuthor(sql, sourceName);
        const result = await deps.translate(
          {
            title: release.title,
            releasedAt: release.releasedAt,
            sourceName,
            blocks: release.blocks,
            images: release.images,
          },
          context,
        );
        usage = result.usage;
        model = result.model;
        const { postId, imageProblems } = await createReleaseDraft(
          sql,
          {
            id: release.id,
            title: release.title,
            originalUrl: release.originalUrl,
            images: release.images,
            sourceName,
            credit: release.credit ?? "Foto: Volvo Cars / divulgação",
          },
          result.output,
          deps,
          author,
        );
        const notes = [result.output.notes, ...imageProblems].filter(Boolean).join("\n");
        const cost = estimateCostUsd(result.model, result.usage);
        costUsd += cost ?? 0;
        await sql`
          update mbs.press_releases set status = 'drafted', post_id = ${postId}, error = null,
            translation = ${sql.json({ ...result.output, notes } as never)}, model = ${result.model},
            usage = ${sql.json(result.usage as never)}, cost_usd = ${cost}, translated_at = now()
          where id = ${release.id}`;
        drafted.push({
          releaseId: release.id,
          title: result.output.title,
          originalTitle: release.title,
        });
      } catch (e) {
        errors++;
        // Tokens spent on a failed attempt still count.
        const failedUsage = usage ?? (e as { usage?: TokenUsage }).usage ?? null;
        const cost = failedUsage && model ? estimateCostUsd(model, failedUsage) : null;
        costUsd += cost ?? 0;
        await sql`
          update mbs.press_releases set status = 'error', error = ${message(e)},
            usage = ${failedUsage ? sql.json(failedUsage as never) : null}
          where id = ${release.id}`;
      }
    }

    let notified = false;
    let notifyError: string | undefined;
    if (drafted.length && deps.notify) {
      try {
        await deps.notify(drafted);
        await sql`update mbs.press_releases set notified_at = now()
                  where id in ${sql(drafted.map((d) => d.releaseId))}`;
        notified = true;
      } catch (e) {
        // The drafts exist; a failed e-mail is only reported.
        notifyError = message(e);
      }
    }

    return {
      queued,
      translated: drafted.length,
      errors,
      costUsd: Math.round(costUsd * 10_000) / 10_000,
      notified,
      ...(notifyError ? { notifyError } : {}),
    };
  });
}
