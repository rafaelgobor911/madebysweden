import "server-only";

import type postgres from "postgres";

import type { EmailMessage } from "@/lib/email/send";
import { errorsReportEmail } from "@/lib/email/templates";
import { runJob } from "@/lib/jobs/runner";

import { unreportedErrors } from "./errors";

type Sql = postgres.Sql;

export interface ReportDeps {
  send: (sql: Sql | postgres.TransactionSql, message: EmailMessage) => Promise<boolean>;
  recipients: string[];
  siteUrl: string;
}

/** At most one e-mail every 6 hours, however many errors happen in between. */
const QUIET_HOURS = 6;

/** E-mails the admins about errors seen since the last report (Phase 9). */
export function reportErrors(sql: Sql, deps: ReportDeps, options: { dryRun?: boolean } = {}) {
  return runJob(sql, "report-errors", options, async ({ write }) => {
    if (!deps.recipients.length) return { sent: 0, reason: "no ADMIN_EMAILS" };
    const rows = await unreportedErrors(sql);
    if (!rows.length) return { sent: 0, errors: 0 };
    const [recent] = await sql`
      select 1 from mbs.email_outbox where kind = 'errors-report'
        and created_at > now() - make_interval(hours => ${QUIET_HOURS})`;
    if (recent) return { sent: 0, errors: rows.length, reason: "quiet period" };
    const items = rows.slice(0, 20).map((r) => ({
      message: r.message.slice(0, 200),
      where: r.routePath ?? r.path ?? "servidor",
      count: r.count,
    }));
    return write(async (tx) => {
      let sent = 0;
      for (const to of deps.recipients) {
        if (await deps.send(tx, errorsReportEmail(to, items, `${deps.siteUrl}/admin/erros`)))
          sent++;
      }
      await tx`update mbs.error_events set notified_at = now()
               where fingerprint in ${tx(rows.map((r) => r.fingerprint))}`;
      return { sent, errors: rows.length };
    });
  });
}
