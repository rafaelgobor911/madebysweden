import "server-only";

import type postgres from "postgres";

import { serverEnv } from "@/lib/env/server";
import { readDeps, translateDeps } from "@/lib/releases/deps";
import { readReleases } from "@/lib/releases/ingest";
import { translateReleases } from "@/lib/releases/pipeline";

import { publishScheduled } from "./publish-scheduled";
import type { JobResult } from "./runner";

type Job = (sql: postgres.Sql, options: { dryRun?: boolean }) => Promise<JobResult>;

/** Jobs callable through /api/cron/<job> (GitHub Actions, D-13). */
export const JOBS: Record<string, Job> = {
  "publish-scheduled": (sql, options) => publishScheduled(sql, options),
  "read-releases": (sql, options) => readReleases(sql, readDeps(serverEnv()), options),
  "translate-releases": (sql, options) =>
    translateReleases(sql, translateDeps(serverEnv()), options),
};
