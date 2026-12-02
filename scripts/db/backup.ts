/**
 * Backups (Phase 9, plan 5: "backups automáticos de banco e uploads, com
 * restauração testada"). Only what is MBS's: the `mbs` schema (never `public`,
 * which is Buy My Volvo's) and the `mbs-media` bucket.
 *
 *   npm run db:backup -- <dir>             dump + media + manifest → <dir>/mbs-backup-<date>.tar.gz.enc
 *   npm run db:restore -- <file.enc> [--replace] [--media] [--to-production]
 *
 * The file is encrypted with BACKUP_PASSPHRASE (AES-256, openssl, PBKDF2): the
 * repository is public and so are its Actions artifacts. Restoring needs the same
 * passphrase. A restore drops and recreates the `mbs` schema only with --replace,
 * and on the production project only with --to-production as well.
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

import { createClient } from "@supabase/supabase-js";

import { connect, isSharedProduction, loadLocalEnv, type Sql } from "./lib";

const BUCKET = "mbs-media";
const LOCAL_MEDIA_DIR = path.join(process.cwd(), ".data", "media");

function run(cmd: string, args: string[], env: Record<string, string> = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: ["ignore", "inherit", "pipe"],
      env: { ...process.env, ...env },
    });
    let stderr = "";
    child.stderr.on("data", (d: Buffer) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(redact(`${cmd} failed (${code}): ${stderr.trim().slice(-600)}`, env))),
    );
  });
}

const decode = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/**
 * libpq settings for pg_dump, pg_restore and psql, read from the connection URL.
 * The URL never goes on their command line (it would show in the process list),
 * and a password with "@" works even when not percent-encoded: libpq splits at the
 * first "@" and would print the rest of the password as a host name in its error
 * (it did, in a public Actions log, on launch day). The URL parser splits at the last.
 */
export function libpqEnv(url: string): Record<string, string> {
  const parsed = new URL(url);
  const env: Record<string, string> = {
    PGHOST: parsed.hostname,
    PGPORT: parsed.port || "5432",
    PGUSER: decode(parsed.username),
    PGPASSWORD: decode(parsed.password),
    PGDATABASE: decode(parsed.pathname.replace(/^\//, "")) || "postgres",
  };
  const sslmode = parsed.searchParams.get("sslmode");
  if (sslmode) env.PGSSLMODE = sslmode;
  return env;
}

/** Error text without the password (and without the URL-encoded form of it). */
export function redact(text: string, env: Record<string, string>): string {
  const secret = env.PGPASSWORD;
  if (!secret) return text;
  return [secret, encodeURIComponent(secret)].reduce(
    (out, s) => (s.length >= 4 ? out.split(s).join("***") : out),
    text,
  );
}

/** Row count of every table in the `mbs` schema (manifest and restore check). */
export async function tableCounts(sql: Sql): Promise<Record<string, number>> {
  const tables = await sql<{ name: string }[]>`
    select table_name as name from information_schema.tables
    where table_schema = 'mbs' and table_type = 'BASE TABLE' order by table_name`;
  const counts: Record<string, number> = {};
  for (const { name } of tables) {
    const [row] = await sql.unsafe(`select count(*)::int as n from mbs."${name}"`);
    counts[name] = Number(row!.n);
  }
  return counts;
}

/** pg_dump of the `mbs` schema only (custom format, with the grants RLS needs). */
export const dumpDatabase = (url: string, file: string) =>
  run(
    "pg_dump",
    ["--format=custom", "--schema=mbs", "--no-owner", `--file=${file}`],
    libpqEnv(url),
  );

export async function restoreDatabase(url: string, file: string, options: { replace: boolean }) {
  const sql = connect(url);
  try {
    const [{ exists } = { exists: false }] = await sql<{ exists: boolean }[]>`
      select exists (select 1 from pg_namespace where nspname = 'mbs') as exists`;
    if (exists && !options.replace) {
      throw new Error(
        "The database already has the mbs schema: pass --replace to drop it and restore.",
      );
    }
    if (exists) await sql.unsafe("drop schema mbs cascade");
    // The extensions the schema uses (already there on Supabase; a new project or database needs them).
    await sql.unsafe("create schema if not exists extensions");
    await sql.unsafe("create extension if not exists unaccent with schema extensions");
    await sql.unsafe("create extension if not exists pg_trgm with schema extensions");
  } finally {
    await sql.end();
  }
  await applyDump(url, file);
}

/**
 * pg_restore → SQL → psql (one transaction, stops at the first error). Settings a
 * newer pg_dump writes that an older server rejects (PostgreSQL 17's
 * transaction_timeout) are dropped, so a backup made with any client version
 * restores into the project's server.
 */
export function applyDump(url: string, file: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const restore = spawn("pg_restore", ["--no-owner", "--file=-", file], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    const connection = libpqEnv(url);
    const psql = spawn(
      "psql",
      ["--quiet", "--no-psqlrc", "--set=ON_ERROR_STOP=1", "--single-transaction"],
      { stdio: ["pipe", "ignore", "pipe"], env: { ...process.env, ...connection } },
    );
    const unsupported = /^SET transaction_timeout\b/;
    let rest = "";
    const filter = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        const lines = (rest + chunk.toString("utf8")).split("\n");
        rest = lines.pop() ?? "";
        done(
          null,
          lines
            .filter((l) => !unsupported.test(l))
            .map((l) => `${l}\n`)
            .join(""),
        );
      },
      flush(done) {
        done(null, unsupported.test(rest) ? "" : rest);
      },
    });
    let stderr = "";
    restore.stderr.on("data", (d: Buffer) => (stderr += d.toString()));
    psql.stderr.on("data", (d: Buffer) => (stderr += d.toString()));
    const exited = (child: ReturnType<typeof spawn>, name: string) =>
      new Promise<void>((ok, fail) => {
        child.on("error", fail);
        child.on("close", (code) =>
          code === 0
            ? ok()
            : fail(
                new Error(
                  redact(`${name} failed (${code}): ${stderr.trim().slice(-600)}`, connection),
                ),
              ),
        );
      });
    Promise.all([
      pipeline(restore.stdout, filter, psql.stdin),
      exited(restore, "pg_restore"),
      exited(psql, "psql"),
    ]).then(() => resolve(), reject);
  });
}

/**
 * What kind of Supabase key this is, without revealing it: the new keys say it in
 * their prefix, the legacy ones carry their role inside the (public) JWT payload.
 */
export function keyKind(key: string): string {
  if (key.startsWith("sb_secret_")) return "secret key (sb_secret_)";
  if (key.startsWith("sb_publishable_")) return "publishable key (public)";
  const [, payload] = key.split(".");
  if (key.split(".").length === 3 && payload) {
    try {
      const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
        role?: unknown;
      };
      return `legacy key, role "${String(claims.role)}"`;
    } catch {
      // not a JWT after all
    }
  }
  return `unrecognized format (${key.length} characters)`;
}

/** Copies every media file into dir: from Supabase Storage when configured, else .data/media. */
export async function collectMedia(dir: string, localDir = LOCAL_MEDIA_DIR) {
  await mkdir(dir, { recursive: true });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    const exists = await stat(localDir).then(
      () => true,
      () => false,
    );
    if (exists) await cp(localDir, dir, { recursive: true });
    return { source: "local" as const, ...(await dirStats(dir)) };
  }
  const client = createClient(url, key, { auth: { persistSession: false } });
  // With an anon or publishable key, RLS hides every bucket and the listing below
  // would come back empty without an error: a backup without its photos.
  const { data: buckets, error: bucketsError } = await client.storage.listBuckets();
  if (bucketsError || !buckets?.length) {
    // the reason is Storage's own message and the key's kind (never the key itself)
    const reason = bucketsError
      ? `Storage said: ${bucketsError.message}`
      : "Storage listed no bucket";
    const direct = await fetch(`${url.replace(/\/+$/, "")}/storage/v1/bucket`, {
      headers: { apikey: key },
    })
      .then(
        async (r) =>
          `${r.status}, ${r.ok ? `${((await r.json()) as unknown[]).length} buckets` : "refused"}`,
      )
      .catch((e: unknown) => (e instanceof Error ? e.message : "failed"));
    throw new Error(
      `SUPABASE_SERVICE_ROLE_KEY does not look like the service_role (secret) key of the project in SUPABASE_URL (${reason}; key kind: ${keyKind(key)}; direct request with the apikey header only: ${direct}), so the photos would be left out of the backup.`,
    );
  }
  if (!buckets.some((b) => b.name === BUCKET))
    return { source: "supabase" as const, ...(await dirStats(dir)) };
  const storage = client.storage.from(BUCKET);
  const walk = async (prefix: string): Promise<string[]> => {
    const files: string[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await storage.list(prefix, { limit: 1000, offset });
      if (error) throw error;
      for (const item of data) {
        const full = prefix ? `${prefix}/${item.name}` : item.name;
        if (item.id === null) files.push(...(await walk(full)));
        else files.push(full);
      }
      if (data.length < 1000) break;
    }
    return files;
  };
  const files = await walk("");
  for (let i = 0; i < files.length; i += 4) {
    await Promise.all(
      files.slice(i, i + 4).map(async (file) => {
        const { data, error } = await storage.download(file);
        if (error) throw error;
        const target = path.join(dir, file);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, Buffer.from(await data.arrayBuffer()));
      }),
    );
  }
  return { source: "supabase" as const, ...(await dirStats(dir)) };
}

/** Uploads the media of a restored backup (files that already exist are kept). */
export async function restoreMedia(dir: string, localDir = LOCAL_MEDIA_DIR) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const files = await listFiles(dir);
  if (!url || !key) {
    await cp(dir, localDir, { recursive: true, force: false });
    return files.length;
  }
  const storage = createClient(url, key, { auth: { persistSession: false } }).storage.from(BUCKET);
  for (const file of files) {
    const body = await readFile(path.join(dir, file));
    const contentType = file.endsWith(".avif") ? "image/avif" : "image/webp";
    const { error } = await storage.upload(file, body, { contentType, upsert: false });
    if (error && !/exists/i.test(error.message)) throw error;
  }
  return files.length;
}

async function listFiles(dir: string, base = ""): Promise<string[]> {
  const entries = await readdir(path.join(dir, base), { withFileTypes: true }).catch(() => []);
  const out: string[] = [];
  for (const e of entries) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await listFiles(dir, rel)));
    else out.push(rel);
  }
  return out;
}

async function dirStats(dir: string) {
  const files = await listFiles(dir);
  let bytes = 0;
  for (const f of files) bytes += (await stat(path.join(dir, f))).size;
  return { files: files.length, bytes };
}

const passphrase = () => {
  const value = process.env.BACKUP_PASSPHRASE ?? "";
  if (value.length < 20)
    throw new Error("BACKUP_PASSPHRASE is missing or too short (20+ characters).");
  return value;
};

/** tar + gzip + AES-256 (openssl, PBKDF2). The passphrase goes by environment, never on the command line. */
export async function seal(dir: string, file: string) {
  const tarFile = `${file}.tar.gz`;
  await run("tar", ["-czf", tarFile, "-C", dir, "."]);
  await run(
    "openssl",
    [
      "enc",
      "-aes-256-cbc",
      "-pbkdf2",
      "-iter",
      "200000",
      "-salt",
      "-in",
      tarFile,
      "-out",
      file,
      "-pass",
      "env:BACKUP_PASSPHRASE",
    ],
    { BACKUP_PASSPHRASE: passphrase() },
  );
  await rm(tarFile);
}

export async function unseal(file: string, dir: string) {
  await mkdir(dir, { recursive: true });
  const tarFile = path.join(dir, "..", `${path.basename(file)}.tar.gz`);
  await run(
    "openssl",
    [
      "enc",
      "-d",
      "-aes-256-cbc",
      "-pbkdf2",
      "-iter",
      "200000",
      "-in",
      file,
      "-out",
      tarFile,
      "-pass",
      "env:BACKUP_PASSPHRASE",
    ],
    { BACKUP_PASSPHRASE: passphrase() },
  );
  await run("tar", ["-xzf", tarFile, "-C", dir]);
  await rm(tarFile);
}

export interface Manifest {
  createdAt: string;
  database: { file: string; sha256: string; tables: Record<string, number> };
  media: { source: "supabase" | "local"; files: number; bytes: number };
}

export async function backup(
  url: string,
  outDir: string,
  log = console.log,
  options: { mediaDir?: string } = {},
): Promise<string> {
  passphrase();
  const work = await mkdtemp(path.join(tmpdir(), "mbs-backup-"));
  try {
    const dump = path.join(work, "mbs.dump");
    await dumpDatabase(url, dump);
    const sql = connect(url);
    const tables = await tableCounts(sql).finally(() => sql.end());
    const media = await collectMedia(path.join(work, "media"), options.mediaDir);
    const manifest: Manifest = {
      createdAt: new Date().toISOString(),
      database: {
        file: "mbs.dump",
        sha256: createHash("sha256")
          .update(await readFile(dump))
          .digest("hex"),
        tables,
      },
      media,
    };
    await writeFile(path.join(work, "manifest.json"), JSON.stringify(manifest, null, 2));
    await mkdir(outDir, { recursive: true });
    const stamp = manifest.createdAt.slice(0, 16).replace(/[:T]/g, "-");
    const file = path.join(outDir, `mbs-backup-${stamp}.tar.gz.enc`);
    await seal(work, file);
    const rows = Object.values(tables).reduce((a, b) => a + b, 0);
    log(
      `• backup: ${Object.keys(tables).length} tables, ${rows} rows, ${media.files} media files → ${file}`,
    );
    return file;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

export async function restore(
  url: string,
  file: string,
  options: { replace: boolean; media: boolean; mediaDir?: string },
  log = console.log,
) {
  const work = await mkdtemp(path.join(tmpdir(), "mbs-restore-"));
  try {
    const dir = path.join(work, "backup");
    await unseal(file, dir);
    const manifest = JSON.parse(
      await readFile(path.join(dir, "manifest.json"), "utf8"),
    ) as Manifest;
    const dump = path.join(dir, manifest.database.file);
    const sha = createHash("sha256")
      .update(await readFile(dump))
      .digest("hex");
    if (sha !== manifest.database.sha256)
      throw new Error("The dump does not match the manifest (corrupted file).");
    await restoreDatabase(url, dump, { replace: options.replace });
    const sql = connect(url);
    const tables = await tableCounts(sql).finally(() => sql.end());
    const differ = Object.entries(manifest.database.tables).filter(([t, n]) => tables[t] !== n);
    if (differ.length) {
      throw new Error(
        `Restored counts differ: ${differ.map(([t, n]) => `${t} ${tables[t]}/${n}`).join(", ")}`,
      );
    }
    const media = options.media ? await restoreMedia(path.join(dir, "media"), options.mediaDir) : 0;
    log(
      `• restore: backup of ${manifest.createdAt}, ${Object.keys(tables).length} tables match the manifest` +
        (options.media ? `, ${media} media files` : " (media not restored: pass --media)"),
    );
    return manifest;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

async function main() {
  loadLocalEnv();
  const [command, target, ...flags] = process.argv.slice(2);
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL is not set.");
  if (command === "backup") {
    await backup(url, target ?? "backups");
  } else if (command === "restore" && target) {
    const sql = connect(url);
    const production = await isSharedProduction(sql).finally(() => sql.end());
    if (production && !flags.includes("--to-production")) {
      throw new Error(
        "DATABASE_URL is the production project: pass --to-production to restore there.",
      );
    }
    await restore(url, target, {
      replace: flags.includes("--replace"),
      media: flags.includes("--media"),
    });
  } else {
    console.error(
      "Usage: npm run db:backup -- <dir> | npm run db:restore -- <file.enc> [--replace] [--media] [--to-production]",
    );
    process.exitCode = 1;
  }
}

if (process.argv[1]?.endsWith("backup.ts")) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
