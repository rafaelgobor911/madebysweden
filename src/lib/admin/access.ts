/**
 * Pure access rules for the admin panel: roles, what each one may open, the
 * test login and its signed cookie. No I/O and no env reads (testable).
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const ROLES = ["admin", "editor", "moderator", "user"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrador",
  editor: "Editor",
  moderator: "Moderador",
  user: "Usuário",
};

/** Areas of the panel. */
export type Area =
  "dashboard" | "content" | "media" | "catalog" | "moderation" | "settings" | "users";

const ACCESS: Record<Role, Area[]> = {
  admin: ["dashboard", "content", "media", "catalog", "moderation", "settings", "users"],
  editor: ["dashboard", "content", "media", "catalog", "moderation"],
  moderator: ["dashboard", "moderation"],
  user: [],
};

export const canAccess = (role: Role, area: Area) => ACCESS[role].includes(area);

export const isStaff = (role: Role) => role !== "user";

export const isAdminEmail = (email: string | null | undefined, adminEmails: string[]) =>
  !!email && adminEmails.includes(email.trim().toLowerCase());

/** Role of a signed-in person: ADMIN_EMAILS always win, otherwise the profile's role. */
export const effectiveRole = (
  email: string,
  adminEmails: string[],
  profileRole: Role | null,
): Role => (isAdminEmail(email, adminEmails) ? "admin" : (profileRole ?? "user"));

/**
 * The test login (no Google) is for e2e tests and the staging review only. It
 * needs the variable, demo mode on and must not be a Vercel production build.
 */
export function testLoginEmail(env: {
  ADMIN_TEST_LOGIN_EMAIL?: string;
  VERCEL_ENV?: string;
  demoMode: boolean;
}): string | null {
  if (!env.ADMIN_TEST_LOGIN_EMAIL || !env.demoMode || env.VERCEL_ENV === "production") return null;
  return env.ADMIN_TEST_LOGIN_EMAIL;
}

export const TEST_SESSION_COOKIE = "mbs_admin_test";
export const TEST_SESSION_HOURS = 12;

const sign = (key: string, payload: string) =>
  createHmac("sha256", `admin-test-session:${key}`).update(payload).digest("base64url");

/** `<base64url(email|expiresAt)>.<hmac>`, signed with HASH_SALT. */
export function createTestSession(key: string, email: string, now = Date.now()): string {
  const payload = Buffer.from(`${email}|${now + TEST_SESSION_HOURS * 3600_000}`).toString(
    "base64url",
  );
  return `${payload}.${sign(key, payload)}`;
}

export function readTestSession(key: string, value: string | undefined, now = Date.now()) {
  if (!value) return null;
  const [payload, mac] = value.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(key, payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const [email, expires] = Buffer.from(payload, "base64url").toString().split("|");
  if (!email || !(Number(expires) > now)) return null;
  return email;
}

/** Basic Auth check for staging (D-12). Any user name, the password must match. */
export function stagingAuthorized(header: string | null, password: string): boolean {
  if (!header?.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice(6), "base64").toString();
  const given = Buffer.from(decoded.slice(decoded.indexOf(":") + 1));
  const expected = Buffer.from(password);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
