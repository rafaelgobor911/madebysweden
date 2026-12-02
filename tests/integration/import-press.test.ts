import path from "node:path";

import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { importPress, releaseInstant } from "../../scripts/content/import-press";
import { bootstrap } from "../../scripts/db/bootstrap";
import { bootstrapIfNeeded, migrate } from "../../scripts/db/lib";
import type { MediaStorage } from "../../src/lib/media/storage";

// The Volvo Car Brasil releases (02/12/2026) imported into a brand-new database
// shaped like production (migrations + bootstrap): published with their own
// dates, photo credited, source linked, forum topic created; a second run adds nothing.

const url = process.env.TEST_DATABASE_URL;
const NAME = "mbs_import_press_test";
const BATCH = path.join(process.cwd(), "content", "press", "2026-volvo-car-brasil");

describe.skipIf(!url)("press import", () => {
  let admin: postgres.Sql;
  let sql: postgres.Sql;
  const stored: string[] = [];
  const storage: MediaStorage = {
    kind: "local",
    put: async (objectPath) => {
      stored.push(objectPath);
    },
  };

  beforeAll(async () => {
    admin = postgres(url!, { max: 1, onnotice: () => {} });
    await admin.unsafe(`drop database if exists ${NAME} with (force)`);
    await admin.unsafe(`create database ${NAME}`);
    const target = new URL(url!);
    target.pathname = `/${NAME}`;
    sql = postgres(target.toString(), { max: 1, onnotice: () => {} });
    await bootstrapIfNeeded(sql, () => {});
    await migrate(sql, () => {});
    await bootstrap(sql, () => {});
  }, 60_000);

  afterAll(async () => {
    await sql?.end();
    await admin?.unsafe(`drop database if exists ${NAME} with (force)`);
    await admin?.end();
  });

  it("lists without writing when not applied", async () => {
    const dry = await importPress(sql, BATCH, { apply: false, storage: null, log: () => {} });
    expect(dry.created).toHaveLength(5);
    const [row] = await sql<
      { n: number }[]
    >`select count(*)::int as n from mbs.posts where type = 'news'`;
    expect(row!.n).toBe(0);
  });

  it("publishes each release with its date, credit, source and forum topic", async () => {
    const result = await importPress(sql, BATCH, { apply: true, storage, log: () => {} });
    expect(result.created).toHaveLength(5);
    const posts = await sql<
      {
        slug: string;
        status: string;
        published_at: Date;
        is_press_release: boolean;
        source_name: string;
        source_url: string;
        credit: string | null;
        author: string;
        media_credit: string | null;
        media_source: string | null;
        topics: number;
      }[]
    >`
      select p.slug, p.status, p.published_at, p.is_press_release, p.source_name, p.source_url, p.credit,
             a.display_name as author, m.credit as media_credit, m.source_url as media_source,
             (select count(*)::int from mbs.forum_topics t where t.article_post_id = p.id) as topics
      from mbs.posts p join mbs.profiles a on a.id = p.author_id
      left join mbs.media m on m.id = p.featured_media_id
      where p.type = 'news' order by p.published_at`;
    expect(posts).toHaveLength(5);
    expect(posts[0]!.slug).toBe("volvo-es90-chega-ao-brasil-com-524-km-de-autonomia");
    expect(posts[0]!.published_at.toISOString()).toBe(releaseInstant("2026-08-27").toISOString());
    for (const p of posts) {
      expect(p.status).toBe("published");
      expect(p.is_press_release).toBe(true);
      expect(p.author).toBe("Volvo Car Brasil");
      expect(p.source_name).toBe("Volvo Car Brasil");
      expect(p.source_url).toMatch(/^https:\/\/www\.volvocars\.com\/br\/media\//);
      expect(p.topics).toBe(1);
    }
    // four releases have a photo (with the credit on the post and on the image); one has none
    const withPhoto = posts.filter((p) => p.media_credit);
    expect(withPhoto).toHaveLength(4);
    for (const p of withPhoto) {
      expect(p.credit).toBe(p.media_credit);
      expect(p.media_credit).toMatch(/Volvo Cars \/ divulgação$/);
      expect(p.media_source).toBe(p.source_url);
    }
    expect(stored.length).toBeGreaterThan(4);
    expect(stored.every((s) => /\.(webp|avif)$/.test(s))).toBe(true);
  });

  it("adds nothing the second time", async () => {
    const again = await importPress(sql, BATCH, { apply: true, storage, log: () => {} });
    expect(again.created).toHaveLength(0);
    expect(again.skipped).toHaveLength(5);
  });
});
