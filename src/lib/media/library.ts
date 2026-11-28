import { randomUUID } from "node:crypto";

import type postgres from "postgres";

import type { Media } from "@/lib/content/queries";

import type { ProcessedImage } from "./process";

type Sql = postgres.Sql;

const MEDIA_COLUMNS = `id, width, height, variants, alt, caption, credit, source_url as "sourceUrl", created_at as "createdAt"`;

export interface LibraryMedia extends Media {
  createdAt: Date;
}

/** Stores the variants and records the image. */
export async function createMedia(
  sql: Sql,
  put: (objectPath: string, data: Buffer, contentType: string) => Promise<void>,
  image: ProcessedImage,
  meta: {
    alt: string;
    credit: string | null;
    caption: string | null;
    sourceUrl: string | null;
    uploadedBy: string;
    actor: string;
  },
  now = new Date(),
): Promise<LibraryMedia> {
  const id = randomUUID();
  const key = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${id}`;
  const variants = [];
  for (const v of image.variants) {
    const objectPath = `${key}-${v.w}.${v.format}`;
    await put(objectPath, v.data, `image/${v.format}`);
    variants.push({ w: v.w, format: v.format, path: objectPath });
  }
  const [row] = await sql<LibraryMedia[]>`
    insert into mbs.media (id, storage_key, width, height, variants, alt, caption, credit, source_url, uploaded_by)
    values (${id}, ${key}, ${image.width}, ${image.height}, ${sql.json(variants)}, ${meta.alt}, ${meta.caption},
            ${meta.credit}, ${meta.sourceUrl}, ${meta.uploadedBy})
    returning ${sql.unsafe(MEDIA_COLUMNS)}`;
  await sql`insert into mbs.audit_log (actor, action, entity, entity_id) values (${meta.actor}, 'media.upload', 'media', ${id})`;
  return row!;
}

export async function listMedia(sql: Sql, q = "", limit = 60): Promise<LibraryMedia[]> {
  const term = q.trim();
  return sql<LibraryMedia[]>`
    select ${sql.unsafe(MEDIA_COLUMNS)} from mbs.media
    where ${term ? sql`mbs.normalize_text(coalesce(alt, '') || ' ' || coalesce(caption, '') || ' ' || coalesce(credit, '')) like '%' || mbs.normalize_text(${term}) || '%'` : sql`true`}
    order by created_at desc limit ${limit}`;
}

export async function updateMedia(
  sql: Sql,
  id: string,
  data: { alt: string; caption: string | null; credit: string | null; sourceUrl: string | null },
  actor: string,
) {
  await sql`update mbs.media set alt = ${data.alt}, caption = ${data.caption}, credit = ${data.credit}, source_url = ${data.sourceUrl}
            where id = ${id}`;
  await sql`insert into mbs.audit_log (actor, action, entity, entity_id, after)
            values (${actor}, 'media.update', 'media', ${id}, ${sql.json(data)})`;
}
