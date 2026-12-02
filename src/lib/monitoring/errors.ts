/**
 * Server errors (Phase 9): grouped by route and message, with a counter. Pure
 * helpers plus the SQL; instrumentation.ts records, the panel lists, the
 * report-errors job e-mails the admins about new ones.
 */
import { createHash } from "node:crypto";

import type postgres from "postgres";

type Sql = postgres.Sql | postgres.TransactionSql;

export interface ErrorReport {
  message: string;
  digest: string | null;
  routePath: string | null;
  routeType: string | null;
  method: string | null;
  /** request path without the query string (it may carry personal data or tokens) */
  path: string | null;
}

/** Control flow Next throws on purpose (notFound, redirect): not errors. */
const CONTROL =
  /^(NEXT_NOT_FOUND|NEXT_REDIRECT|NEXT_HTTP_ERROR_FALLBACK|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT_SIDE_RENDERING)/;

export function toReport(
  error: unknown,
  request: { path?: string; method?: string } | null,
  context: { routePath?: string; routeType?: string } | null,
): ErrorReport | null {
  const message = (error instanceof Error ? error.message : String(error)).trim();
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String((error as { digest: unknown }).digest)
      : null;
  if (CONTROL.test(message) || (digest && CONTROL.test(digest))) return null;
  return {
    // e-mails and long numbers out of the message (it is shown in the panel and by e-mail)
    message:
      message
        .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[e-mail]")
        .replace(/\d{6,}/g, "[número]")
        .slice(0, 500) || "(sem mensagem)",
    digest: digest?.slice(0, 100) ?? null,
    routePath: context?.routePath?.slice(0, 200) ?? null,
    routeType: context?.routeType?.slice(0, 20) ?? null,
    method: request?.method?.slice(0, 10) ?? null,
    path: request?.path ? request.path.split("?")[0]!.slice(0, 300) : null,
  };
}

export const fingerprint = (r: ErrorReport) =>
  createHash("sha256")
    .update(`${r.routeType}|${r.routePath}|${r.message.replace(/\d+/g, "0")}`)
    .digest("hex")
    .slice(0, 32);

export async function recordError(sql: Sql, report: ErrorReport) {
  await sql`
    insert into mbs.error_events (fingerprint, message, digest, route_path, route_type, method, path)
    values (${fingerprint(report)}, ${report.message}, ${report.digest}, ${report.routePath},
      ${report.routeType}, ${report.method}, ${report.path})
    on conflict (fingerprint) do update set
      count = mbs.error_events.count + 1, last_seen_at = now(), digest = excluded.digest,
      path = excluded.path, method = excluded.method`;
}

export interface ErrorRow {
  fingerprint: string;
  message: string;
  routePath: string | null;
  routeType: string | null;
  path: string | null;
  count: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
  notifiedAt: Date | null;
}

export async function listErrors(sql: Sql, limit = 100): Promise<ErrorRow[]> {
  return sql<ErrorRow[]>`
    select fingerprint, message, route_path as "routePath", route_type as "routeType", path, count,
      first_seen_at as "firstSeenAt", last_seen_at as "lastSeenAt", notified_at as "notifiedAt"
    from mbs.error_events order by last_seen_at desc limit ${limit}`;
}

/** Errors seen since they were last e-mailed (or never e-mailed). */
export async function unreportedErrors(sql: Sql) {
  return sql<ErrorRow[]>`
    select fingerprint, message, route_path as "routePath", route_type as "routeType", path, count,
      first_seen_at as "firstSeenAt", last_seen_at as "lastSeenAt", notified_at as "notifiedAt"
    from mbs.error_events
    where notified_at is null or last_seen_at > notified_at
    order by last_seen_at desc limit 50`;
}

export async function clearErrors(sql: Sql, fingerprints: string[] | "all") {
  if (fingerprints === "all") await sql`delete from mbs.error_events`;
  else if (fingerprints.length)
    await sql`delete from mbs.error_events where fingerprint in ${sql(fingerprints)}`;
}

/**
 * For errors a route catches and answers itself (onRequestError never sees them):
 * same record as an uncaught error, and never throws (monitoring must not break a reply).
 */
export async function recordCaught(sql: Sql, error: unknown, route: string, method = "POST") {
  try {
    const report = toReport(
      error,
      { path: route, method },
      { routePath: route, routeType: "route" },
    );
    if (report) await recordError(sql, report);
  } catch {
    // the database may be the problem
  }
}

/** Supabase refused the server key (wrong, public or legacy-disabled): say it plainly to the team. */
export const isKeyRefusal = (error: unknown) =>
  /api key|jwt|jws|row-level security|service_role|secret key|signature|unauthorized/i.test(
    error instanceof Error ? error.message : String(error),
  );
