import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { bootstrap } from "../../scripts/db/bootstrap";
import { bootstrapIfNeeded, migrate } from "../../scripts/db/lib";
import { FORUM_CATEGORIES, PAGES } from "../../scripts/db/structure";

// The production bootstrap (Phase 9) on a brand-new database, like production
// on launch day: migrations, then the structure, twice (the second run adds nothing).

const url = process.env.TEST_DATABASE_URL;
const NAME = "mbs_bootstrap_test";

describe.skipIf(!url)("production bootstrap", () => {
  let admin: postgres.Sql;
  let sql: postgres.Sql;

  beforeAll(async () => {
    admin = postgres(url!, { max: 1, onnotice: () => {} });
    await admin.unsafe(`drop database if exists ${NAME} with (force)`);
    await admin.unsafe(`create database ${NAME}`);
    const target = new URL(url!);
    target.pathname = `/${NAME}`;
    sql = postgres(target.toString(), { max: 1, onnotice: () => {} });
    await bootstrapIfNeeded(sql, () => {});
    await migrate(sql, () => {});
  }, 60_000);

  afterAll(async () => {
    await sql?.end();
    await admin?.unsafe(`drop database if exists ${NAME} with (force)`);
    await admin?.end();
  });

  it("creates the structure without anything fictitious, and is idempotent", async () => {
    const first = await bootstrap(sql, () => {});
    expect(first.models).toBeGreaterThan(30);
    expect(first.categories).toBe(7);
    expect(first.forumAreas).toBe(FORUM_CATEGORIES.length);
    expect(first.pages).toBe(PAGES.length);
    // every area but "Notícias e matérias" (its topics are the articles)
    expect(first.welcomeTopics).toBe(FORUM_CATEGORIES.length - 1);

    const second = await bootstrap(sql, () => {});
    expect(second).toEqual({ models: 0, categories: 0, forumAreas: 0, pages: 0, welcomeTopics: 0 });

    const [counts] = await sql<
      { profiles: number; posts: number; replies: number; listings: number; pinned: number }[]
    >`
      select (select count(*) from mbs.profiles)::int as profiles,
        (select count(*) from mbs.posts where type <> 'page')::int as posts,
        (select count(*) from mbs.forum_posts)::int as replies,
        (select count(*) from mbs.part_listings)::int as listings,
        (select count(*) from mbs.forum_topics where pinned and status = 'closed')::int as pinned`;
    // only the team's byline; no articles, replies or ads
    expect(counts).toEqual({
      profiles: 1,
      posts: 0,
      replies: 0,
      listings: 0,
      pinned: FORUM_CATEGORIES.length - 1,
    });

    const [area] = await sql<{ topics_count: number }[]>`
      select topics_count from mbs.forum_categories where slug = 'apresentacoes'`;
    expect(area!.topics_count).toBe(1);
    const [setting] = await sql<{ value: unknown }[]>`
      select value from mbs.app_settings where key = 'forum_first_post_area'`;
    expect(setting!.value).toBe("apresentacoes");
  });

  it("never changes what the panel edited", async () => {
    await sql`update mbs.posts set title = 'Quem somos' where type = 'page' and slug = 'sobre'`;
    await sql`update mbs.forum_categories set name = 'Geral e off-topic' where slug = 'geral'`;
    await bootstrap(sql, () => {});
    const [page] = await sql<{ title: string }[]>`select title from mbs.posts where slug = 'sobre'`;
    const [cat] = await sql<
      { name: string }[]
    >`select name from mbs.forum_categories where slug = 'geral'`;
    expect(page!.title).toBe("Quem somos");
    expect(cat!.name).toBe("Geral e off-topic");
  });
});
