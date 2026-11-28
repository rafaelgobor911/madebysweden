import { z } from "zod";

import { databaseUrlProblem } from "./database-url";

/**
 * Trims every value (a pasted secret often ends with a line break) and treats
 * empty strings (e.g. `FOO=` in a .env file) as "not set".
 */
const blankToUndefined = (value: unknown) => {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
};

const siteUrl = (fallback: string) =>
  z.preprocess(
    blankToUndefined,
    z
      .url()
      .default(fallback)
      .transform((url) => url.replace(/\/+$/, "")),
  );

const flag = (fallback: "true" | "false") =>
  z.preprocess(
    blankToUndefined,
    z
      .enum(["true", "false", "1", "0"])
      .default(fallback)
      .transform((v) => v === "true" || v === "1"),
  );

export const DEFAULT_SITE_NAME = "Made by Sweden";
/** Canonical production address (set NEXT_PUBLIC_SITE_URL to it in production). */
export const PRODUCTION_SITE_URL = "https://madebysweden.com.br";
export const DEFAULT_SITE_URL = "http://localhost:3000";
/** Buy My Volvo, the ecosystem's car marketplace. */
export const DEFAULT_BMV_URL = "https://buymyvolvo.com.br";

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_NAME: z.preprocess(
    blankToUndefined,
    z.string().min(1).default(DEFAULT_SITE_NAME),
  ),
  NEXT_PUBLIC_SITE_URL: siteUrl(DEFAULT_SITE_URL),
  NEXT_PUBLIC_BMV_URL: siteUrl(DEFAULT_BMV_URL),
  /**
   * Search engines may index the site only when this is on (production at
   * launch). Local, preview and staging stay out of Google by default.
   */
  NEXT_PUBLIC_ALLOW_INDEXING: flag("false"),
  /** Supabase project (Auth and public Storage URLs). Without it, media are served from /media locally. */
  NEXT_PUBLIC_SUPABASE_URL: z.preprocess(blankToUndefined, z.url().optional()),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.preprocess(blankToUndefined, z.string().min(1).optional()),
  /** Previews and staging: shows the "fictitious data" banner and allows the test login. */
  NEXT_PUBLIC_DEMO_MODE: flag("false"),
});

const optionalString = z.preprocess(blankToUndefined, z.string().min(1).optional());
const optionalSecret = z.preprocess(blankToUndefined, z.string().min(32).optional());

export const serverEnvSchema = z.object({
  /** Postgres connection string. On Supabase, use the pooler URL (transaction mode). */
  DATABASE_URL: z.preprocess(
    blankToUndefined,
    z
      .string()
      .optional()
      .superRefine((value, ctx) => {
        const problem = value ? databaseUrlProblem(value) : null;
        if (problem) ctx.addIssue({ code: "custom", message: problem });
      }),
  ),
  /** Supabase Storage (media) and Auth. Without them, media stay in .data/ (dev and tests only). */
  SUPABASE_SERVICE_ROLE_KEY: optionalString,
  /** >= 32 random characters; protects /api/cron/<job>. */
  CRON_SECRET: optionalSecret,
  /** >= 32 random characters; signs test sessions (and, later, hashes IPs). */
  HASH_SALT: optionalSecret,
  /** E-mails that are always admins (comma separated). Other roles live in mbs.profiles. */
  ADMIN_EMAILS: z.preprocess(
    blankToUndefined,
    z
      .string()
      .optional()
      .transform((raw) =>
        (raw ?? "")
          .split(",")
          .map((email) => email.trim().toLowerCase())
          .filter(Boolean),
      )
      .pipe(z.array(z.email())),
  ),
  /**
   * Test-only login (e2e, staging review): signs in as this e-mail without Google.
   * Works only with NEXT_PUBLIC_DEMO_MODE on and outside Vercel production.
   */
  ADMIN_TEST_LOGIN_EMAIL: z.preprocess(blankToUndefined, z.email().toLowerCase().optional()),
  /** When set, the whole site asks for this password (Basic Auth): staging until launch (D-12). */
  STAGING_PASSWORD: optionalString,
  /** Set by Vercel: "production", "preview" or "development". */
  VERCEL_ENV: z.preprocess(blankToUndefined, z.string().optional()),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EnvError";
  }
}

function formatIssues(error: z.ZodError): string {
  return error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n");
}

export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  const result = publicEnvSchema.safeParse(source);
  if (!result.success) {
    throw new EnvError(`Invalid public environment variables:\n${formatIssues(result.error)}`);
  }
  return result.data;
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    throw new EnvError(`Invalid server environment variables:\n${formatIssues(result.error)}`);
  }
  return result.data;
}

type RequiredKeys<T> = { [K in keyof T]-?: Exclude<T[K], undefined> };

/**
 * Narrows an env object, throwing a clear error listing every missing key.
 * Use at the entry point of a feature (e.g. `requireKeys(serverEnv(), ["ANTHROPIC_API_KEY"])`).
 */
export function requireKeys<T extends object, K extends keyof T>(
  env: T,
  keys: readonly K[],
): T & RequiredKeys<Pick<T, K>> {
  const missing = keys.filter((key) => {
    const value = env[key];
    return value === undefined || (Array.isArray(value) && value.length === 0);
  });
  if (missing.length > 0) {
    throw new EnvError(
      `Missing required environment variables: ${missing.map(String).join(", ")}. See .env.example.`,
    );
  }
  return env as T & RequiredKeys<Pick<T, K>>;
}
