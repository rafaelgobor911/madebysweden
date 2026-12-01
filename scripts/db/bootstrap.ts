/**
 * Production bootstrap (Phase 9): the structure the site needs to open, with
 * nothing fictitious. Idempotent: it only inserts what is missing and never
 * changes or deletes anything (what the panel edited stays as it is). Touches
 * only the `mbs` schema, so it is safe on the project shared with Buy My Volvo.
 * Runs after the migrations (`npm run db:bootstrap`, or the "Banco: migrations"
 * workflow with "bootstrap" checked).
 */
import { bodyToText, slugify } from "../../src/lib/content/body";

import { pendingMigrations, type Sql } from "./lib";
import {
  CONTENT_CATEGORIES,
  FORUM_CATEGORIES,
  FORUM_SECTIONS,
  insertTaxonomy,
  PAGES,
  TEAM,
  welcomeTopic,
} from "./structure";

export interface BootstrapResult {
  models: number;
  categories: number;
  forumAreas: number;
  pages: number;
  welcomeTopics: number;
}

export async function bootstrap(sql: Sql, log = console.log): Promise<BootstrapResult> {
  const pending = await pendingMigrations(sql);
  if (pending.length) {
    throw new Error(`Pending migrations (${pending.join(", ")}): run db:migrate first.`);
  }
  const result = await sql.begin(async (tx) => {
    const count = async (table: string) =>
      Number((await tx.unsafe(`select count(*)::int as n from mbs.${table}`))[0]!.n);
    const before = {
      models: await count("vehicle_models"),
      categories: await count("categories"),
      forumAreas: await count("forum_categories"),
    };

    await insertTaxonomy(tx);

    for (const [i, cat] of CONTENT_CATEGORIES.entries()) {
      await tx`insert into mbs.categories (slug, name, sort_order) values (${cat.slug}, ${cat.name}, ${i})
               on conflict (slug) do nothing`;
    }

    // Settings the seed also sets (D-92/D-100): first post reviewed, starting in the introductions.
    for (const [key, value] of [
      ["ads_enabled", false],
      ["forum_review_first_posts", 1],
      ["forum_first_post_area", "apresentacoes"],
    ] as const) {
      await tx`insert into mbs.app_settings (key, value) values (${key}, ${tx.json(value)})
               on conflict (key) do nothing`;
    }

    const [team] = await tx<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, bio)
      values (${TEAM.handle}, ${TEAM.name}, 'editor', 'Avisos e boas-vindas da equipe do site.')
      on conflict (handle) do update set handle = excluded.handle
      returning id`;

    for (const [i, s] of FORUM_SECTIONS.entries()) {
      await tx`insert into mbs.forum_sections (id, name, description, sort_order)
               values (${s.id}, ${s.name}, ${s.description}, ${i}) on conflict (id) do nothing`;
    }
    const models = new Set(
      (await tx<{ id: string }[]>`select id from mbs.vehicle_models`).map((m) => m.id),
    );
    for (const [
      i,
      [section, slug, name, description, ids, staffOnly],
    ] of FORUM_CATEGORIES.entries()) {
      await tx`
        insert into mbs.forum_categories (section_id, slug, name, description, model_ids, staff_only, sort_order)
        values (${section}, ${slug}, ${name}, ${description}, ${ids.filter((id) => models.has(id))},
          ${staffOnly ?? false}, ${i})
        on conflict (slug) do nothing`;
    }

    let pages = 0;
    for (const page of PAGES) {
      const [exists] =
        await tx`select 1 from mbs.posts where type = 'page' and slug = ${page.slug}`;
      if (exists) continue;
      const [row] = await tx<{ id: string }[]>`
        insert into mbs.posts (type, status, slug, title, body, body_text, author_id, published_at)
        values ('page', 'published', ${page.slug}, ${page.title}, ${tx.json(page.body as never)},
          ${bodyToText(page.body)}, ${team!.id}, now())
        returning id`;
      await tx`insert into mbs.post_revisions (post_id, version, title, body, editor_id)
               values (${row!.id}, 1, ${page.title}, ${tx.json(page.body as never)}, ${team!.id})`;
      pages++;
    }

    // One pinned, closed welcome topic per area (skipped where the team already has one).
    let welcome = 0;
    const areas = await tx<
      { id: string; section_id: string; slug: string; name: string; description: string | null }[]
    >`select id, section_id, slug, name, description from mbs.forum_categories order by sort_order`;
    for (const area of areas) {
      const topic = welcomeTopic(area.section_id, area.slug, area.name, area.description);
      if (!topic) continue;
      const [exists] = await tx`
        select 1 from mbs.forum_topics where category_id = ${area.id} and author_id = ${team!.id} and pinned`;
      if (exists) continue;
      await tx`
        insert into mbs.forum_topics (category_id, author_id, last_post_author_id, kind, title, slug, body,
          body_text, status, pinned)
        values (${area.id}, ${team!.id}, ${team!.id}, 'discussion', ${topic.title}, ${slugify(topic.title)},
          ${tx.json(topic.body as never)}, ${bodyToText(topic.body)}, 'closed', true)`;
      welcome++;
    }

    // Area counters (as recountCategory does in the app).
    await tx`
      update mbs.forum_categories c set
        topics_count = (select count(*) from mbs.forum_topics t where t.category_id = c.id and t.status in ('open', 'closed')),
        posts_count = (select count(*) from mbs.forum_topics t where t.category_id = c.id and t.status in ('open', 'closed'))
          + (select count(*) from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
             where t.category_id = c.id and p.status = 'visible' and t.status in ('open', 'closed')),
        last_post_at = (select max(t.last_post_at) from mbs.forum_topics t
                        where t.category_id = c.id and t.status in ('open', 'closed'))`;

    return {
      models: (await count("vehicle_models")) - before.models,
      categories: (await count("categories")) - before.categories,
      forumAreas: (await count("forum_categories")) - before.forumAreas,
      pages,
      welcomeTopics: welcome,
    };
  });
  log(
    `• bootstrap: +${result.models} models, +${result.categories} categories, +${result.forumAreas} forum areas, +${result.pages} pages, +${result.welcomeTopics} welcome topics`,
  );
  return result;
}
