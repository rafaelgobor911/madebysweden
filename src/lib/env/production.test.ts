import { describe, expect, it } from "vitest";

import { productionProblems } from "./production";

const good = {
  NEXT_PUBLIC_SITE_URL: "https://madebysweden.com.br",
  NEXT_PUBLIC_DEMO_MODE: "false",
  DATABASE_URL: "postgresql://u:p@pooler.example:6543/postgres",
  HASH_SALT: "a".repeat(48),
  CRON_SECRET: "b".repeat(48),
  ADMIN_EMAILS: "dono@example.com",
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  MAIL_SMTP_USER: "nao-responda@madebysweden.com.br",
  MAIL_SMTP_PASSWORD: "mail-password",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site-key",
  TURNSTILE_SECRET_KEY: "secret-key",
  LEGAL_CONTROLLER_DOCUMENT: "CNPJ 00.000.000/0001-00",
  NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-TESTE12345",
  BMV_SUPABASE_URL: "https://example.supabase.co",
  BMV_SUPABASE_ANON_KEY: "anon-key",
};

describe("productionProblems", () => {
  it("accepts a complete production setup", () => {
    expect(productionProblems(good)).toEqual([]);
  });

  it("refuses demo mode, the test login, test salts and a missing site URL", () => {
    const problems = productionProblems({
      ...good,
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      NEXT_PUBLIC_DEMO_MODE: "true",
      ADMIN_TEST_LOGIN_EMAIL: "admin.teste@example.com",
      HASH_SALT: "e2e-only-salt-not-a-secret-0000000000",
      CRON_SECRET: undefined,
      SUPABASE_SERVICE_ROLE_KEY: " ",
    });
    expect(problems).toEqual([
      "NEXT_PUBLIC_SITE_URL must be the https address of the site (no path).",
      "NEXT_PUBLIC_DEMO_MODE must be off in production.",
      "ADMIN_TEST_LOGIN_EMAIL must not be set in production.",
      "CRON_SECRET is required in production.",
      "SUPABASE_SERVICE_ROLE_KEY is required in production.",
      "HASH_SALT must be a long random value of its own (not a test value).",
    ]);
  });
  it("refuses a public key pasted as the secret one", () => {
    const anon = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from('{"role":"anon"}').toString("base64url")}.sig`;
    for (const key of ["sb_publishable_abc", anon]) {
      expect(productionProblems({ ...good, SUPABASE_SERVICE_ROLE_KEY: key })[0]).toMatch(
        /^SUPABASE_SERVICE_ROLE_KEY is a public key/,
      );
    }
    expect(productionProblems({ ...good, SUPABASE_SERVICE_ROLE_KEY: "sb_secret_abc" })).toEqual([]);
  });

  it("refuses the staging password in production", () => {
    expect(productionProblems({ ...good, STAGING_PASSWORD: "x" })).toEqual([
      "STAGING_PASSWORD must not be set in production (the public site would ask for it).",
    ]);
  });
});
