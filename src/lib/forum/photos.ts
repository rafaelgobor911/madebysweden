/**
 * Images uploaded in the editor but never used (the member gave up on the
 * post), and photos of ads never sent: deleted after a day, files included
 * (LGPD: keep only what is used).
 * Images in edit history are kept with it.
 */
import type postgres from "postgres";

import { runJob } from "@/lib/jobs/runner";
import type { MediaStorage } from "@/lib/media/storage";

export function cleanForumPhotos(
  sql: postgres.Sql,
  storage: MediaStorage | null,
  options: { dryRun?: boolean } = {},
) {
  return runJob(sql, "clean-forum-photos", options, async ({ write, dryRun }) => {
    const orphans = await sql<{ id: string; variants: { path: string }[] }[]>`
      select ph.id, ph.variants from mbs.member_photos ph
      where ph.created_at < now() - interval '1 day' and (
        (ph.kind = 'forum'
          and not exists (select 1 from mbs.forum_topics t where strpos(t.body::text, ph.id::text) > 0)
          and not exists (select 1 from mbs.forum_posts p where strpos(p.body::text, ph.id::text) > 0)
          and not exists (select 1 from mbs.forum_edits e where strpos(e.body::text, ph.id::text) > 0))
        -- photos uploaded for an ad that was never sent
        or (ph.kind = 'part' and ph.part_listing_id is null))
      limit 200`;
    if (!orphans.length) return { removed: 0 };
    await write(
      (tx) => tx`delete from mbs.member_photos where id in ${tx(orphans.map((o) => o.id))}`,
    );
    if (!dryRun) {
      await storage
        ?.remove?.(orphans.flatMap((o) => o.variants.map((v) => v.path)))
        .catch(() => {});
    }
    return { removed: orphans.length };
  });
}
