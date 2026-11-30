import { connection } from "next/server";

import { db } from "@/lib/db/client";
import { maintenanceMode } from "@/lib/maintenance";

/**
 * Health check for the availability monitor (Phase 9, "Site: disponibilidade"
 * workflow): 200 when the database answers, 503 when it does not. Says nothing
 * about the data; `maintenance` tells the monitor a planned stop is on.
 */
export async function GET() {
  await connection();
  let database = false;
  try {
    await Promise.race([
      db()`select 1`,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3000)),
    ]);
    database = true;
  } catch {
    database = false;
  }
  return Response.json(
    { ok: database, database, maintenance: maintenanceMode() },
    { status: database ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
