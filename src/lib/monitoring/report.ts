/**
 * Records a server error (called by src/instrumentation.ts). Uses its own small
 * connection: instrumentation runs outside the app's server-only modules.
 * Never throws: reporting an error must not break the response.
 */
import postgres from "postgres";

import { recordError, toReport } from "./errors";

let sql: postgres.Sql | null = null;

export async function reportServerError(
  error: unknown,
  request: { path?: string; method?: string },
  context: { routePath?: string; routeType?: string },
) {
  const report = toReport(error, request, context);
  const url = process.env.DATABASE_URL?.trim();
  if (!report || !url) return;
  try {
    sql ??= postgres(url, {
      max: 1,
      prepare: false,
      connect_timeout: 5,
      idle_timeout: 20,
      onnotice: () => {},
    });
    await recordError(sql, report);
  } catch {
    // the database may be the problem itself: Vercel's logs still have the error
  }
}
