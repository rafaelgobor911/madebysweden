import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { EmailMessage } from "@/lib/email/send";
import { clearErrors, listErrors, recordError, toReport } from "@/lib/monitoring/errors";
import { reportErrors } from "@/lib/monitoring/report-job";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("server errors and the admins' report", () => {
  let sql: postgres.Sql;
  const sent: EmailMessage[] = [];
  const deps = {
    send: async (tx: postgres.Sql | postgres.TransactionSql, message: EmailMessage) => {
      sent.push(message);
      await tx`insert into mbs.email_outbox (to_address, kind, subject, status) values (${message.to}, ${message.kind}, ${message.subject}, 'logged')`;
      return true;
    },
    recipients: ["dono@example.com"],
    siteUrl: "https://madebysweden.com.br",
  };

  beforeAll(async () => {
    sql = postgres(url!, { max: 2, onnotice: () => {} });
    await clearErrors(sql, "all");
    await sql`delete from mbs.email_outbox where kind = 'errors-report'`;
  });
  afterAll(async () => {
    await clearErrors(sql, "all");
    await sql.end();
  });

  it("groups repeated errors and e-mails a summary once, then waits", async () => {
    const report = toReport(
      new Error("connection refused"),
      { path: "/forum?x=1", method: "GET" },
      {
        routePath: "/forum",
        routeType: "render",
      },
    )!;
    await recordError(sql, report);
    await recordError(sql, report);
    const [row] = await listErrors(sql);
    expect(row).toMatchObject({ routePath: "/forum", path: "/forum", count: 2 });

    const first = await reportErrors(sql, deps);
    expect(first.stats).toMatchObject({ sent: 1, errors: 1 });
    expect(sent[0]!.subject).toBe("1 erro novo no Made by Sweden");
    expect(sent[0]!.text).toContain("/forum (2×): connection refused");
    expect(sent[0]!.text).toContain("https://madebysweden.com.br/admin/erros");

    // nothing new: no e-mail
    expect((await reportErrors(sql, deps)).stats).toMatchObject({ sent: 0, errors: 0 });
    // happens again within 6 hours: recorded, but the e-mail waits
    await recordError(sql, report);
    expect((await reportErrors(sql, deps)).stats).toMatchObject({
      sent: 0,
      reason: "quiet period",
    });
    expect(sent).toHaveLength(1);
  });
});
