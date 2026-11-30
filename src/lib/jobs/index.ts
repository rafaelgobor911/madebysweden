import "server-only";

import type postgres from "postgres";

import { accountMail } from "@/lib/auth";
import { sendEmail } from "@/lib/email/send";
import { serverEnv } from "@/lib/env/server";
import { sendNotifications } from "@/lib/forum/notifications";
import { cleanForumPhotos } from "@/lib/forum/photos";
import { mediaStorage } from "@/lib/media/storage";
import { reportErrors } from "@/lib/monitoring/report-job";
import { expireParts } from "@/lib/parts/write";
import { readDeps, translateDeps } from "@/lib/releases/deps";
import { readReleases } from "@/lib/releases/ingest";
import { translateReleases } from "@/lib/releases/pipeline";
import { site } from "@/lib/site";

import { publishScheduled } from "./publish-scheduled";
import type { JobResult } from "./runner";

type Job = (sql: postgres.Sql, options: { dryRun?: boolean }) => Promise<JobResult>;

/** Jobs callable through /api/cron/<job> (GitHub Actions, D-13). */
export const JOBS: Record<string, Job> = {
  "publish-scheduled": (sql, options) => publishScheduled(sql, options),
  "read-releases": (sql, options) => readReleases(sql, readDeps(serverEnv()), options),
  "translate-releases": (sql, options) =>
    translateReleases(sql, translateDeps(serverEnv()), options),
  "expire-parts": (sql, options) => expireParts(sql, options),
  "send-notifications": (sql, options) => {
    const mail = accountMail();
    return sendNotifications(
      sql,
      { send: (tx, message) => sendEmail(tx, message, mail), siteUrl: site.url },
      options,
    );
  },
  "clean-forum-photos": (sql, options) => cleanForumPhotos(sql, mediaStorage(), options),
  "report-errors": (sql, options) => {
    const mail = accountMail();
    return reportErrors(
      sql,
      {
        send: (tx, message) => sendEmail(tx, message, mail),
        recipients: serverEnv().ADMIN_EMAILS,
        siteUrl: site.url,
      },
      options,
    );
  },
};
