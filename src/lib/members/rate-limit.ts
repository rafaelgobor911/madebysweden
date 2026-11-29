/**
 * Fixed-window rate limits in mbs.rate_limits. Keys carry a salted hash of the
 * IP or e-mail, never the value itself (LGPD, rule 6).
 */
import { createHash } from "node:crypto";

import type postgres from "postgres";

export const hashKey = (salt: string, value: string) =>
  createHash("sha256")
    .update(`${salt}:${value.trim().toLowerCase()}`)
    .digest("base64url")
    .slice(0, 32);

/** Counts one hit; true when the key went over `limit` in the current window. */
export async function overLimit(
  sql: postgres.Sql,
  key: string,
  limit: number,
  windowSeconds: number,
  now = new Date(),
): Promise<boolean> {
  const start = new Date(Math.floor(now.getTime() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const [row] = await sql<{ hits: number }[]>`
    insert into mbs.rate_limits (key, window_start) values (${key}, ${start})
    on conflict (key, window_start) do update set hits = mbs.rate_limits.hits + 1
    returning hits`;
  // Old windows are cleaned up now and then.
  if (Math.random() < 0.02)
    await sql`delete from mbs.rate_limits where window_start < now() - interval '1 day'`;
  return (row?.hits ?? 0) > limit;
}
