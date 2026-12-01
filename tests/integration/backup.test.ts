import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { backup, restore, tableCounts } from "../../scripts/db/backup";
import { bootstrapIfNeeded } from "../../scripts/db/lib";

// Backup and restore, end to end (Phase 9, "restauração testada"): the seeded test
// database and a media folder go into an encrypted file, which is restored into a
// brand-new database and folder; every table must come back with the same rows.

const url = process.env.TEST_DATABASE_URL;
const NAME = "mbs_restore_test";
const MEDIA = "2026/11/0b1f3c2e-8a4d-4f6b-9c1e-2d3f4a5b6c7d-640.webp";

describe.skipIf(!url)("backup and restore", () => {
  let admin: postgres.Sql;
  let target: string;
  let work: string;
  const env = { ...process.env };

  beforeAll(async () => {
    process.env.BACKUP_PASSPHRASE = "teste-de-backup-com-frase-longa-0001";
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    work = await mkdtemp(path.join(tmpdir(), "mbs-backup-test-"));
    await mkdir(path.join(work, "media", "2026", "11"), { recursive: true });
    await writeFile(path.join(work, "media", MEDIA), Buffer.from("imagem de teste"));
    admin = postgres(url!, { max: 1, onnotice: () => {} });
    await admin.unsafe(`drop database if exists ${NAME} with (force)`);
    await admin.unsafe(`create database ${NAME}`);
    const u = new URL(url!);
    u.pathname = `/${NAME}`;
    target = u.toString();
    const sql = postgres(target, { max: 1, onnotice: () => {} });
    await bootstrapIfNeeded(sql, () => {}); // Supabase roles and auth schema, as in a real project
    await sql.end();
  }, 60_000);

  afterAll(async () => {
    process.env = env;
    await admin?.unsafe(`drop database if exists ${NAME} with (force)`);
    await admin?.end();
    if (work) await rm(work, { recursive: true, force: true });
  });

  it("restores every table and the media from the encrypted file", async () => {
    const file = await backup(url!, path.join(work, "out"), () => {}, {
      mediaDir: path.join(work, "media"),
    });
    expect(file).toMatch(/mbs-backup-.*\.tar\.gz\.enc$/);
    // encrypted: no readable SQL or text inside
    const bytes = await readFile(file);
    expect(bytes.subarray(0, 8).toString()).toBe("Salted__");
    expect(bytes.toString("latin1")).not.toContain("forum_topics");

    const restoredMedia = path.join(work, "restored-media");
    const manifest = await restore(
      target,
      file,
      { replace: false, media: true, mediaDir: restoredMedia },
      () => {},
    );
    const source = postgres(url!, { max: 1, onnotice: () => {} });
    const restored = postgres(target, { max: 1, onnotice: () => {} });
    try {
      const [a, b] = await Promise.all([tableCounts(source), tableCounts(restored)]);
      expect(b).toEqual(a);
      expect(a.forum_topics).toBeGreaterThan(0);
      expect(manifest.media.files).toBe(1);
      // the public schema (Buy My Volvo's) is never part of the backup
      const [pub] = await restored<{ n: number }[]>`
        select count(*)::int as n from information_schema.tables where table_schema = 'public'`;
      expect(pub!.n).toBe(0);
      // RLS and grants came back: anon reads public topics, never the e-mail outbox
      await restored.begin(async (tx) => {
        await tx`set local role anon`;
        const topics = await tx`select 1 from mbs.forum_topics limit 1`;
        expect(topics.length).toBe(1);
      });
      const [grants] = await restored<
        { title: boolean; categories: boolean; contact: boolean; outbox: boolean }[]
      >`
        select has_column_privilege('anon', 'mbs.forum_topics', 'title', 'select') as title,
               has_table_privilege('anon', 'mbs.part_categories', 'select') as categories,
               has_column_privilege('anon', 'mbs.part_listings', 'contact_whatsapp', 'select') as contact,
               has_table_privilege('anon', 'mbs.email_outbox', 'select') as outbox`;
      expect(grants).toEqual({ title: true, categories: true, contact: false, outbox: false });
    } finally {
      await source.end();
      await restored.end();
    }
    expect(await readdir(path.join(restoredMedia, "2026", "11"))).toEqual([path.basename(MEDIA)]);

    // a second restore needs --replace; a wrong passphrase fails
    await expect(restore(target, file, { replace: false, media: false }, () => {})).rejects.toThrow(
      /--replace/,
    );
    process.env.BACKUP_PASSPHRASE = "outra-frase-que-nao-abre-o-arquivo";
    await expect(
      restore(target, file, { replace: true, media: false }, () => {}),
    ).rejects.toThrow();
  }, 120_000);
});
