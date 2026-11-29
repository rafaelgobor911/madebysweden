import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { isSharedProduction } from "../../scripts/db/lib";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("schema mbs", () => {
  let sql: postgres.Sql;
  beforeAll(() => {
    sql = postgres(url!, { max: 2, onnotice: () => {} });
  });
  afterAll(() => sql.end());

  /** Runs `fn` as the anonymous visitor, like the public pages do. */
  const asAnon = <T>(fn: (tx: postgres.TransactionSql) => Promise<T>) =>
    sql.begin(async (tx) => {
      await tx`set local role anon`;
      return fn(tx);
    }) as Promise<T>;

  it("has RLS enabled on every table", async () => {
    const rows = await sql<{ relname: string }[]>`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'mbs' and c.relkind = 'r' and not c.relrowsecurity
        and c.relname <> 'schema_migrations'`;
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  it("shows anon only public posts (published or scheduled in the past)", async () => {
    const statuses = await asAnon(
      (tx) => tx<{ status: string }[]>`select distinct status from mbs.posts order by status`,
    );
    expect(statuses.map((r) => r.status)).toEqual(["published"]);

    // The seed's scheduled post may have been published by the jobs test: keep one in the future.
    const [future] = await sql<{ id: string }[]>`
      insert into mbs.posts (type, status, slug, title, body, body_text, scheduled_for)
      values ('news', 'scheduled', ${`agendado-${Date.now()}`}, 'Agendado de teste',
        '{"type":"doc","content":[]}', '', now() + interval '3 days')
      returning id`;
    const hidden = await asAnon((tx) => tx`select id from mbs.posts where id = ${future!.id}`);
    expect(hidden).toHaveLength(0);

    await sql
      .begin(async (tx) => {
        await tx`update mbs.posts set scheduled_for = now() - interval '1 minute' where id = ${future!.id}`;
        await tx`set local role anon`;
        const visible = await tx`select id from mbs.posts where id = ${future!.id}`;
        expect(visible).toHaveLength(1);
        throw new Rollback();
      })
      .catch((e) => {
        if (!(e instanceof Rollback)) throw e;
      });
  });

  it("never exposes private columns or internal tables to anon", async () => {
    await expect(asAnon((tx) => tx`select email from mbs.profiles limit 1`)).rejects.toThrow(
      /permission denied/,
    );
    await expect(asAnon((tx) => tx`select auth_user_id from mbs.profiles limit 1`)).rejects.toThrow(
      /permission denied/,
    );
    for (const table of ["post_revisions", "audit_log", "app_settings", "job_runs", "job_locks"]) {
      await expect(asAnon((tx) => tx.unsafe(`select 1 from mbs.${table} limit 1`))).rejects.toThrow(
        /permission denied/,
      );
    }
    await expect(
      asAnon((tx) => tx`insert into mbs.tags (slug, name) values ('x', 'x')`),
    ).rejects.toThrow(/permission denied/);
  });

  it("keeps tags and models of drafts hidden from anon", async () => {
    const leaked = await asAnon(
      (tx) => tx`
        select pm.post_id from mbs.post_models pm
        where not exists (select 1 from mbs.posts p where p.id = pm.post_id)`,
    );
    expect(leaked).toHaveLength(0);
  });

  it("keeps the audit log append-only", async () => {
    await sql`insert into mbs.audit_log (actor, action, entity) values ('test', 'test', 'test')`;
    await expect(sql`delete from mbs.audit_log where actor = 'test'`).rejects.toThrow(
      /append-only/,
    );
    await expect(sql`update mbs.audit_log set action = 'x' where actor = 'test'`).rejects.toThrow(
      /append-only/,
    );
  });

  it("searches in Portuguese without accents", async () => {
    const rows = await asAnon(
      (tx) => tx<{ slug: string }[]>`
        select slug from mbs.posts
        where search_vector @@ websearch_to_tsquery('mbs.pt_unaccent', 'robos fabrica')`,
    );
    expect(rows.map((r) => r.slug)).toContain("volvo-cars-treina-robos-humanoides-hexagon-ghent");
  });

  it("tolerates typos through word similarity", async () => {
    for (const [q, slug] of [
      ["XC6O", "xc60-t8-usado-o-que-observar"],
      ["pilot asist", "pilot-assist-na-pratica"],
    ] as const) {
      const rows = await asAnon(
        (tx) => tx<{ slug: string }[]>`
          select slug from mbs.posts
          where mbs.normalize_text(${q}) operator(extensions.<%) mbs.normalize_text(title)`,
      );
      expect(
        rows.map((r) => r.slug),
        q,
      ).toContain(slug);
    }
  });

  it("recognizes the shared production project by BMV's tables", async () => {
    expect(await isSharedProduction(sql)).toBe(false);
    await sql
      .begin(async (tx) => {
        await tx`create table public.listings (id int)`;
        expect(await isSharedProduction(tx as unknown as postgres.Sql)).toBe(true);
        throw new Rollback();
      })
      .catch((e) => {
        if (!(e instanceof Rollback)) throw e;
      });
  });
});

class Rollback extends Error {}
