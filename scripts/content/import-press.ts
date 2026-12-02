/**
 * One-off import of press releases kept as files (content/press/<batch>/*.md),
 * asked for by Rafa on 02/12/2026 to start the news archive. Each file becomes a
 * news post through the panel's own code (createPost/savePost: forum topic,
 * redirects, audit), published with the original release date. Its photo is
 * processed like any upload (sizes, no metadata) and carries the credit and the
 * source link (rules 3 and 6). Idempotent: a post at the same address is skipped.
 * This is not the release pipeline (rule 4 is about that one): it runs only by
 * hand, and lists what it would do unless --apply is given.
 *
 *   npm run content:import-press -- content/press/2026-volvo-car-brasil [--apply]
 *
 * Runs with the react-server condition (package.json), so the panel's modules load.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import type postgres from "postgres";

import { postFormSchema } from "../../src/lib/admin/post-form";
import { createPost, savePost } from "../../src/lib/admin/posts";
import { slugify } from "../../src/lib/content/body";
import { createMedia } from "../../src/lib/media/library";
import { processImage } from "../../src/lib/media/process";
import type { MediaStorage } from "../../src/lib/media/storage";
import { RELEASE_IMAGE_MAX_BYTES, releasesAuthor } from "../../src/lib/releases/draft";
import { parsePressFile, type PressFile } from "./press-file";

type Sql = postgres.Sql;

const ACTOR = "script:import-press";

/** 10:00 in São Paulo on the release's date (the time of day is not in the releases). */
export const releaseInstant = (date: string) => new Date(`${date}T10:00:00-03:00`);

export interface ImportResult {
  created: { file: string; slug: string }[];
  skipped: { file: string; slug: string; reason: string }[];
}

export async function importPress(
  sql: Sql,
  dir: string,
  options: { apply: boolean; storage: MediaStorage | null; log?: (line: string) => void },
): Promise<ImportResult> {
  const log = options.log ?? console.log;
  const files = (await readdir(dir)).filter((f) => f.endsWith(".md")).sort();
  if (!files.length) throw new Error(`No .md files in ${dir}.`);

  // Read and check everything first: one bad file stops the import before any write.
  const items: { file: string; press: PressFile; slug: string; image: Buffer | null }[] = [];
  for (const file of files) {
    const press = parsePressFile(await readFile(path.join(dir, file), "utf8"));
    const image = press.image ? await readFile(path.join(dir, press.image.file)) : null;
    items.push({ file, press, slug: press.slug || slugify(press.title), image });
  }
  const categories = await sql<{ id: string; slug: string }[]>`select id, slug from mbs.categories`;
  const models = new Set(
    (await sql<{ id: string }[]>`select id from mbs.vehicle_models`).map((m) => m.id),
  );
  for (const { file, press } of items) {
    if (press.category && !categories.some((c) => c.slug === press.category)) {
      throw new Error(`${file}: unknown category "${press.category}".`);
    }
    const unknown = press.models.filter((m) => !models.has(m));
    if (unknown.length) throw new Error(`${file}: unknown models ${unknown.join(", ")}.`);
  }
  if (options.apply && items.some((i) => i.image) && !options.storage) {
    throw new Error(
      "Image storage is not configured (NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY).",
    );
  }
  // Check the photo storage before any write (a wrong key fails on the first upload).
  if (options.apply && items.some((i) => i.image) && options.storage?.check) {
    await options.storage.check();
  }

  const result: ImportResult = { created: [], skipped: [] };
  for (const { file, press, slug, image } of items) {
    const [existing] = await sql<{ id: string }[]>`
      select id from mbs.posts where type = 'news' and slug = ${slug}`;
    if (existing) {
      result.skipped.push({ file, slug, reason: "already exists" });
      log(`• ${file}: already on the site (/noticias/${slug}), skipped`);
      continue;
    }
    if (!options.apply) {
      result.created.push({ file, slug });
      log(`• ${file}: would publish /noticias/${slug} dated ${press.date}`);
      continue;
    }

    const author = await releasesAuthor(sql, press.sourceName);
    const editor = { profileId: author.profileId, actor: ACTOR };
    let featuredMediaId = "";
    if (press.image && image && options.storage) {
      const media = await createMedia(
        sql,
        options.storage.put,
        await processImage(image, { maxBytes: RELEASE_IMAGE_MAX_BYTES }),
        {
          alt: press.image.alt,
          caption: press.image.caption || null,
          credit: press.credit,
          sourceUrl: press.sourceUrl,
          uploadedBy: author.profileId,
          actor: ACTOR,
        },
      );
      featuredMediaId = media.id;
    }
    const input = postFormSchema.parse({
      action: "publish",
      type: "news",
      title: press.title,
      slug,
      dek: press.dek,
      body: JSON.stringify(press.body),
      categoryId: categories.find((c) => c.slug === press.category)?.id ?? "",
      tagIds: [],
      modelIds: press.models,
      featuredMediaId,
      socialMediaId: "",
      seoTitle: "",
      seoDescription: "",
      credit: press.image ? press.credit : "",
      sourceName: press.sourceName,
      sourceUrl: press.sourceUrl,
      isPressRelease: true,
      featured: false,
      appliesModels: "",
      appliesYears: "",
      appliesEngines: "",
      reviewedAt: "",
      scheduledFor: "",
    });
    const postId = await createPost(sql, {
      type: "news",
      authorId: author.profileId,
      actor: ACTOR,
    });
    const saved = await savePost(sql, postId, input, editor);
    // The archive keeps the release's own date (savePost publishes "now").
    await sql`update mbs.posts set published_at = ${releaseInstant(press.date)} where id = ${postId}`;
    await sql`insert into mbs.audit_log (actor, action, entity, entity_id, after)
              values (${ACTOR}, 'post.published_at', 'post', ${postId},
                      ${sql.json({ publishedAt: press.date, file } as never)})`;
    result.created.push({ file, slug: saved.slug });
    log(`• ${file}: published ${saved.path} dated ${press.date}`);
  }
  return result;
}

async function main() {
  const { connect, loadLocalEnv } = await import("../db/lib");
  loadLocalEnv();
  const [dir, ...flags] = process.argv.slice(2);
  if (!dir) {
    console.error("Usage: npm run content:import-press -- <folder> [--apply]");
    process.exitCode = 1;
    return;
  }
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL is not set.");
  const apply = flags.includes("--apply");
  const { mediaStorage } = await import("../../src/lib/media/storage");
  const sql = connect(url);
  try {
    const result = await importPress(sql, dir, { apply, storage: apply ? mediaStorage() : null });
    console.log(
      apply
        ? `Done: ${result.created.length} published, ${result.skipped.length} skipped.`
        : `Dry run: ${result.created.length} to publish, ${result.skipped.length} skipped. Pass --apply to publish.`,
    );
  } finally {
    await sql.end();
  }
}

if (process.argv[1]?.endsWith("import-press.ts")) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
