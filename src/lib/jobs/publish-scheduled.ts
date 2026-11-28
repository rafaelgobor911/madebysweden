import type postgres from "postgres";

import { runJob } from "./runner";

/**
 * Turns scheduled posts whose time has come into published posts. Pages already
 * show them on time (RLS treats a past `scheduled_for` as public); this job makes
 * the state explicit, writes the audit log and refreshes cached pages.
 */
export function publishScheduled(sql: postgres.Sql, options: { dryRun?: boolean } = {}) {
  return runJob(sql, "publish-scheduled", options, async ({ write }) => {
    const published = await write(async (tx) => {
      const rows = await tx<{ id: string; type: string; slug: string }[]>`
        update mbs.posts set status = 'published', published_at = scheduled_for
        where status = 'scheduled' and scheduled_for <= now()
        returning id, type, slug`;
      for (const r of rows) {
        await tx`insert into mbs.audit_log (actor, action, entity, entity_id, after)
                 values ('job:publish-scheduled', 'post.publish', 'post', ${r.id}, ${tx.json({ type: r.type, slug: r.slug })})`;
      }
      return rows;
    });
    return { published: published.length, slugs: published.map((r) => r.slug) };
  });
}

export const JOBS = {
  "publish-scheduled": publishScheduled,
} as const;

export type JobName = keyof typeof JOBS;
