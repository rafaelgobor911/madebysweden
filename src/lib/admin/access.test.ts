import { describe, expect, it } from "vitest";

import {
  canAccess,
  createTestSession,
  effectiveRole,
  readTestSession,
  stagingAuthorized,
  testLoginEmail,
} from "./access";

const KEY = "test-key-test-key-test-key-test-key-0000";

describe("roles", () => {
  it("lets each role open only its areas", () => {
    expect(canAccess("admin", "users")).toBe(true);
    expect(canAccess("editor", "content")).toBe(true);
    expect(canAccess("editor", "settings")).toBe(false);
    expect(canAccess("editor", "users")).toBe(false);
    expect(canAccess("moderator", "content")).toBe(false);
    expect(canAccess("moderator", "moderation")).toBe(true);
    expect(canAccess("editor", "moderation")).toBe(true);
    expect(canAccess("user", "moderation")).toBe(false);
    expect(canAccess("user", "dashboard")).toBe(false);
  });

  it("makes ADMIN_EMAILS admins regardless of the stored role", () => {
    expect(effectiveRole("rafa@example.com", ["rafa@example.com"], "user")).toBe("admin");
    expect(effectiveRole("ana@example.com", ["rafa@example.com"], "editor")).toBe("editor");
    expect(effectiveRole("ana@example.com", ["rafa@example.com"], null)).toBe("user");
  });
});

describe("test login", () => {
  it("exists only with demo mode, outside Vercel production", () => {
    const base = { ADMIN_TEST_LOGIN_EMAIL: "admin.teste@example.com" };
    expect(testLoginEmail({ ...base, demoMode: true })).toBe("admin.teste@example.com");
    expect(testLoginEmail({ ...base, demoMode: false })).toBeNull();
    expect(testLoginEmail({ ...base, demoMode: true, VERCEL_ENV: "production" })).toBeNull();
    expect(testLoginEmail({ demoMode: true })).toBeNull();
  });

  it("signs the session and rejects tampering or expiry", () => {
    const now = Date.now();
    const cookie = createTestSession(KEY, "admin.teste@example.com", now);
    expect(readTestSession(KEY, cookie, now)).toBe("admin.teste@example.com");
    expect(readTestSession("other-key-other-key-other-key-00000000", cookie, now)).toBeNull();
    expect(readTestSession(KEY, cookie.replace(/.$/, "x"), now)).toBeNull();
    expect(readTestSession(KEY, cookie, now + 13 * 3600_000)).toBeNull();
  });
});

describe("staging password", () => {
  const header = (user: string, pass: string) =>
    `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`;
  it("accepts any user name with the right password", () => {
    expect(stagingAuthorized(header("rafa", "s3nha:forte"), "s3nha:forte")).toBe(true);
    expect(stagingAuthorized(header("x", "errada"), "s3nha:forte")).toBe(false);
    expect(stagingAuthorized(null, "s3nha:forte")).toBe(false);
  });
});
