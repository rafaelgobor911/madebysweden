import { databaseUrlProblem } from "./database-url";
import { isPublicKey, supabaseKeyKind } from "./supabase-key";

/**
 * Settings a Vercel production deployment must (and must not) have. Checked by
 * next.config.ts when VERCEL_ENV=production: a wrong setting fails the build
 * instead of going live (same guard as Buy My Volvo). Pure; reads only the
 * object it gets.
 */
export function productionProblems(env: Record<string, string | undefined>): string[] {
  const problems: string[] = [];
  const set = (key: string) => !!env[key]?.trim();
  const siteUrl = env.NEXT_PUBLIC_SITE_URL?.trim() ?? "";
  if (!/^https:\/\/[^/]+$/.test(siteUrl.replace(/\/+$/, ""))) {
    problems.push("NEXT_PUBLIC_SITE_URL must be the https address of the site (no path).");
  }
  if (["true", "1"].includes(env.NEXT_PUBLIC_DEMO_MODE?.trim() ?? "")) {
    problems.push("NEXT_PUBLIC_DEMO_MODE must be off in production.");
  }
  if (set("ADMIN_TEST_LOGIN_EMAIL")) {
    problems.push("ADMIN_TEST_LOGIN_EMAIL must not be set in production.");
  }
  if (set("STAGING_PASSWORD")) {
    problems.push(
      "STAGING_PASSWORD must not be set in production (the public site would ask for it).",
    );
  }
  for (const key of [
    "DATABASE_URL",
    "HASH_SALT",
    "CRON_SECRET",
    "ADMIN_EMAILS",
    // Auth (panel login) and Storage (media): without them nobody signs in and
    // uploads would go to the server's disk, which Vercel throws away.
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    // Account e-mails (confirmation, password reset): without them nobody can sign up.
    "MAIL_SMTP_USER",
    "MAIL_SMTP_PASSWORD",
    // Anti-robot check at sign-up and on first posts (D-95).
    "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
    "TURNSTILE_SECRET_KEY",
    // CPF or CNPJ of who answers for the site, in the legal texts (D-101).
    "LEGAL_CONTROLLER_DOCUMENT",
    // Audience measurement, with consent (plan 4.9, D-108).
    "NEXT_PUBLIC_GA_MEASUREMENT_ID",
    // Cars for sale from Buy My Volvo on the home page and model hubs (D-102).
    "BMV_SUPABASE_URL",
    "BMV_SUPABASE_ANON_KEY",
  ]) {
    if (!set(key)) problems.push(`${key} is required in production.`);
  }
  // A public key pasted as the secret one: uploads, sign-up e-mails and backups fail.
  if (set("SUPABASE_SERVICE_ROLE_KEY") && isPublicKey(env.SUPABASE_SERVICE_ROLE_KEY!)) {
    problems.push(
      `SUPABASE_SERVICE_ROLE_KEY is a public key (${supabaseKeyKind(env.SUPABASE_SERVICE_ROLE_KEY!)}): use the project's secret key (sb_secret_…).`,
    );
  }
  const dbProblem = set("DATABASE_URL") ? databaseUrlProblem(env.DATABASE_URL!) : null;
  if (dbProblem) problems.push(`DATABASE_URL: ${dbProblem}`);
  for (const key of ["HASH_SALT", "CRON_SECRET"]) {
    const value = env[key]?.trim() ?? "";
    if (value && (value.length < 32 || /not-a-secret|e2e|ci-only/i.test(value))) {
      problems.push(`${key} must be a long random value of its own (not a test value).`);
    }
  }
  return problems;
}
