import "server-only";

import { supabaseConfigured } from "@/lib/admin/supabase";
import { db } from "@/lib/db/client";
import { smtpMailer } from "@/lib/email/send";
import { publicEnv } from "@/lib/env/public";
import { serverEnv } from "@/lib/env/server";

import type { AuthBackend } from "./backend";
import { localAuthBackend } from "./local";
import { supabaseAuthBackend } from "./supabase";

/**
 * The login provider of this environment: Supabase when configured; the local
 * stand-in only in demo mode, outside Vercel production, with HASH_SALT to sign
 * its cookie (D-73); otherwise none (accounts unavailable).
 */
export function authBackend(): AuthBackend | null {
  const env = serverEnv();
  if (supabaseConfigured()) return supabaseAuthBackend(env);
  if (publicEnv.NEXT_PUBLIC_DEMO_MODE && env.VERCEL_ENV !== "production" && env.HASH_SALT) {
    return localAuthBackend(db(), env.HASH_SALT);
  }
  return null;
}

/** The account mailer (null: e-mails are only logged), and whether to keep their text. */
export function accountMail() {
  const env = serverEnv();
  return {
    mailer:
      env.MAIL_SMTP_USER && env.MAIL_SMTP_PASSWORD
        ? smtpMailer({
            host: env.MAIL_SMTP_HOST,
            port: env.MAIL_SMTP_PORT,
            user: env.MAIL_SMTP_USER,
            password: env.MAIL_SMTP_PASSWORD,
          })
        : null,
    keepBody: publicEnv.NEXT_PUBLIC_DEMO_MODE,
  };
}
