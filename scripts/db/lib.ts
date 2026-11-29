/**
 * Database tooling shared by the CLI and the integration tests (same approach as
 * Buy My Volvo). Never imported by the Next.js app.
 *
 * MBS keeps its own migration registry in `mbs.schema_migrations` (D-06), so it
 * never competes with BMV's `supabase_migrations` in the shared project.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import postgres from "postgres";

import { databaseUrlProblem } from "../../src/lib/env/database-url";

// Scripts, Vitest and Playwright all run from the repository root.
const ROOT = process.cwd();
export const MIGRATIONS_DIR = path.join(ROOT, "supabase/migrations");
const BOOTSTRAP_FILE = path.join(ROOT, "supabase/local/bootstrap.sql");
const DEV_AUTH_FILE = path.join(ROOT, "supabase/local/dev-auth.sql");
const LOCAL_MARKER = "madebysweden-local-bootstrap";

export type Sql = postgres.Sql;

/** Loads .env.local / .env (if present) for scripts run outside Next.js. */
export function loadLocalEnv() {
  for (const file of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(path.join(ROOT, file));
    } catch {
      // file not present
    }
  }
}

export function connect(raw: string | undefined): Sql {
  const url = raw?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  }
  const problem = databaseUrlProblem(url);
  if (problem) throw new Error(`DATABASE_URL inválida: ${problem}`);
  return postgres(url, { max: 1, onnotice: () => {}, prepare: false });
}

export function isLocalUrl(url: string): boolean {
  const host = new URL(url.trim()).hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "postgres";
}

/** Recreates Supabase's roles and `auth` schema on a plain Postgres. No-op on Supabase. */
export async function bootstrapIfNeeded(sql: Sql, log = console.log) {
  const [row] = await sql<{ exists: boolean; comment: string | null }[]>`
    select exists (select 1 from pg_namespace where nspname = 'auth') as exists,
           obj_description((select oid from pg_namespace where nspname = 'auth'), 'pg_namespace') as comment`;
  if (row?.exists && row.comment !== LOCAL_MARKER) return; // a real Supabase project
  await sql.unsafe(await readFile(BOOTSTRAP_FILE, "utf8"));
  await sql.unsafe(`comment on schema auth is '${LOCAL_MARKER}'`);
  // Local stand-in for Supabase Auth logins (idempotent).
  await sql.unsafe(await readFile(DEV_AUTH_FILE, "utf8"));
  if (!row?.exists) log("• local bootstrap applied (Supabase roles and schemas)");
}

async function migrationFiles() {
  return (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();
}

async function appliedVersions(sql: Sql): Promise<Set<string>> {
  const [{ exists } = { exists: false }] = await sql<{ exists: boolean }[]>`
    select to_regclass('mbs.schema_migrations') is not null as exists`;
  if (!exists) return new Set();
  const rows = await sql<{ version: string }[]>`select version from mbs.schema_migrations`;
  return new Set(rows.map((r) => r.version));
}

/** Migration files not applied yet (read-only). */
export async function pendingMigrations(sql: Sql): Promise<string[]> {
  const applied = await appliedVersions(sql);
  return (await migrationFiles()).filter((f) => !applied.has(f.split("_")[0]!));
}

/** Applies pending migrations, each in its own transaction. */
export async function migrate(sql: Sql, log = console.log): Promise<string[]> {
  await bootstrapIfNeeded(sql, log);
  const applied = await appliedVersions(sql);
  const ran: string[] = [];
  for (const file of await migrationFiles()) {
    const [version, ...rest] = file.replace(/\.sql$/, "").split("_");
    if (!version || applied.has(version)) continue;
    const content = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(content);
      await tx.unsafe(`create table if not exists mbs.schema_migrations (
        version text primary key, name text not null, applied_at timestamptz not null default now())`);
      await tx`insert into mbs.schema_migrations (version, name) values (${version}, ${rest.join("_")})`;
    });
    log(`• applied ${file}`);
    ran.push(file);
  }
  return ran;
}

/**
 * The shared production project also holds Buy My Volvo (`public.listings`).
 * Seeds and resets refuse any database that looks like it.
 */
export async function isSharedProduction(sql: Sql): Promise<boolean> {
  const [row] = await sql<
    { bmv: boolean }[]
  >`select to_regclass('public.listings') is not null as bmv`;
  return Boolean(row?.bmv);
}

/** Drops the `mbs` schema. Local databases only. */
export async function reset(sql: Sql, url: string, log = console.log) {
  if (!isLocalUrl(url)) {
    throw new Error(`Refusing to reset a non-local database (${new URL(url).hostname}).`);
  }
  await sql.unsafe(`drop schema if exists mbs cascade;`);
  // The local stand-in for Supabase Auth goes too (recreated by migrate).
  await sql.unsafe(`drop schema if exists mbs_local cascade;`);
  await sql.unsafe(`do $$ begin
    if obj_description('auth'::regnamespace, 'pg_namespace') = '${LOCAL_MARKER}' then delete from auth.users; end if;
  exception when invalid_schema_name then null; end $$;`);
  log("• local database reset (schemas mbs and mbs_local dropped)");
}
