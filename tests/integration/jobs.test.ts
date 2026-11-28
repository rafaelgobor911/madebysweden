import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { publishScheduled } from "@/lib/jobs/publish-scheduled";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("publish-scheduled", () => {
  let sql: postgres.Sql;
  beforeAll(() => {
    sql = postgres(url!, { max: 3, onnotice: () => {} });
  });
  afterAll(() => sql.end());

  it("publishes only posts whose time has come, and dry runs write nothing", async () => {
    const [post] = await sql<{ id: string }[]>`select id from mbs.posts where status = 'scheduled'`;
    await sql`update mbs.posts set scheduled_for = now() - interval '5 minutes' where id = ${post!.id}`;

    const dry = await publishScheduled(sql, { dryRun: true });
    expect(dry).toMatchObject({ status: "ok", stats: { published: 1 } });
    const [still] = await sql<
      { status: string }[]
    >`select status from mbs.posts where id = ${post!.id}`;
    expect(still!.status).toBe("scheduled");

    const real = await publishScheduled(sql);
    expect(real).toMatchObject({ status: "ok", stats: { published: 1 } });
    const [after] = await sql<{ status: string; published_at: Date; scheduled_for: Date }[]>`
      select status, published_at, scheduled_for from mbs.posts where id = ${post!.id}`;
    expect(after!.status).toBe("published");
    expect(after!.published_at.getTime()).toBe(after!.scheduled_for.getTime());

    const [audit] = await sql<{ count: string }[]>`
      select count(*)::text as count from mbs.audit_log where action = 'post.publish' and entity_id = ${post!.id}`;
    expect(audit!.count).toBe("1");

    const again = await publishScheduled(sql);
    expect(again.stats).toMatchObject({ published: 0 });
  });

  it("skips a run while another one holds the lock", async () => {
    await sql`insert into mbs.job_locks (job, locked_until, holder) values ('publish-scheduled', now() + interval '1 minute', 'other')`;
    const result = await publishScheduled(sql);
    expect(result.status).toBe("skipped");
    await sql`delete from mbs.job_locks where job = 'publish-scheduled'`;
  });
});
