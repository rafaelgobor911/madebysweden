import { timingSafeEqual } from "node:crypto";

import { revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";

import { CONTENT_TAG } from "@/lib/content/queries";
import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";
import { type JobName, JOBS } from "@/lib/jobs/publish-scheduled";

function authorized(request: NextRequest, secret: string) {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Scheduled jobs, called by GitHub Actions (.github/workflows/jobs.yml) with
 * `Authorization: Bearer <CRON_SECRET>`. `?dry_run=1` runs without writing.
 */
async function handle(request: NextRequest, { params }: RouteContext<"/api/cron/[job]">) {
  const secret = serverEnv().CRON_SECRET;
  if (!secret)
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!authorized(request, secret))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { job } = await params;
  if (!(job in JOBS)) return NextResponse.json({ error: `unknown job: ${job}` }, { status: 404 });

  const dryRun = request.nextUrl.searchParams.get("dry_run") === "1";
  const result = await JOBS[job as JobName](db(), { dryRun });
  if (result.status === "ok" && !dryRun) revalidateTag(CONTENT_TAG, "max");
  return NextResponse.json(
    { job, dryRun, ...result },
    { status: result.status === "error" ? 500 : 200 },
  );
}

export const GET = handle;
export const POST = handle;
