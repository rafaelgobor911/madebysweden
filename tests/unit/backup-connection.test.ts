import { describe, expect, it } from "vitest";

import { libpqEnv, redact } from "../../scripts/db/backup";
import {
  isPublicKey,
  isServiceKey,
  supabaseKeyKind as keyKind,
} from "../../src/lib/env/supabase-key";

// pg_dump, pg_restore and psql get the connection through libpq variables, never
// the URL: a password with "@" broke the first production backup and libpq printed
// part of it as a host name in a public Actions log (launch day, 02/12/2026).

describe("libpqEnv", () => {
  it("splits at the last @, so a password with @ works without encoding", () => {
    const env = libpqEnv(
      "postgresql://postgres.abcdefgh:s3cret@Part2@aws-0-us-east-1.pooler.supabase.com:5432/postgres",
    );
    expect(env).toEqual({
      PGHOST: "aws-0-us-east-1.pooler.supabase.com",
      PGPORT: "5432",
      PGUSER: "postgres.abcdefgh",
      PGPASSWORD: "s3cret@Part2",
      PGDATABASE: "postgres",
    });
  });

  it("decodes an encoded password and keeps sslmode", () => {
    const env = libpqEnv("postgres://user:a%40b%2Fc@localhost/mbs?sslmode=require");
    expect(env.PGPASSWORD).toBe("a@b/c");
    expect(env.PGPORT).toBe("5432");
    expect(env.PGDATABASE).toBe("mbs");
    expect(env.PGSSLMODE).toBe("require");
  });
});

describe("redact", () => {
  it("removes the password, plain or encoded, from error text", () => {
    const env = { PGPASSWORD: "s3cret@Part2" };
    expect(redact('could not translate host name "Part2@host" … s3cret@Part2', env)).toBe(
      'could not translate host name "Part2@host" … ***',
    );
    expect(redact("url postgres://u:s3cret%40Part2@h", env)).toBe("url postgres://u:***@h");
  });
});

describe("keyKind", () => {
  const jwt = (role: string) =>
    `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.sig`;
  it("names the kind of key without showing it", () => {
    expect(keyKind("sb_secret_abc123")).toBe("secret key (sb_secret_)");
    expect(keyKind("sb_publishable_abc123")).toBe("publishable key (public)");
    expect(keyKind(jwt("anon"))).toBe('legacy key, role "anon"');
    expect(keyKind(jwt("service_role"))).toBe('legacy key, role "service_role"');
    expect(keyKind("something-else")).toBe("unrecognized format (14 characters)");
    expect(isServiceKey("sb_secret_abc")).toBe(true);
    expect(isServiceKey(jwt("service_role"))).toBe(true);
    expect(isServiceKey(jwt("anon"))).toBe(false);
    expect(isPublicKey("sb_publishable_abc")).toBe(true);
    expect(isPublicKey(jwt("anon"))).toBe(true);
    expect(isPublicKey("sb_secret_abc")).toBe(false);
  });
});
