import "server-only";

/**
 * Local stand-in for Supabase Auth (D-73): development, tests and CI only, in
 * demo mode, without a Supabase project, never on Vercel production. Logins in
 * the local auth.users plus mbs_local (supabase/local/dev-auth.sql); the
 * session is a cookie signed with HASH_SALT.
 */
import { createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

import { cookies } from "next/headers";
import type postgres from "postgres";

import type { AuthBackend, LinkType } from "./backend";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const LOCAL_SESSION_COOKIE = "mbs_local_session";
const SESSION_DAYS = 30;
const LINK_HOURS: Record<LinkType, number> = { signup: 24, magiclink: 1, recovery: 1 };

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 32);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const hash = await scryptAsync(password, Buffer.from(saltHex, "hex"), 32);
  const expected = Buffer.from(hashHex, "hex");
  return expected.length === hash.length && timingSafeEqual(expected, hash);
}

const sign = (key: string, payload: string) =>
  createHmac("sha256", `local-session:${key}`).update(payload).digest("base64url");

export function createLocalSession(key: string, userId: string, now = Date.now()) {
  const payload = Buffer.from(`${userId}|${now + SESSION_DAYS * 86_400_000}`).toString("base64url");
  return `${payload}.${sign(key, payload)}`;
}

export function readLocalSession(key: string, value: string | undefined, now = Date.now()) {
  if (!value) return null;
  const [payload, mac] = value.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(key, payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const [userId, expires] = Buffer.from(payload, "base64url").toString().split("|");
  if (!userId || !(Number(expires) > now)) return null;
  return userId;
}

export function localAuthBackend(sql: postgres.Sql, sessionKey: string): AuthBackend {
  const setSession = async (userId: string) => {
    (await cookies()).set(LOCAL_SESSION_COOKIE, createLocalSession(sessionKey, userId), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DAYS * 86_400,
    });
  };
  const newToken = async (userId: string, type: LinkType) => {
    const token = randomBytes(24).toString("hex");
    await sql`insert into mbs_local.tokens (token_hash, user_id, type, expires_at)
              values (${token}, ${userId}, ${type}, now() + make_interval(hours => ${LINK_HOURS[type]}))`;
    return token;
  };
  const userByEmail = async (email: string) =>
    (
      await sql<{ id: string; password_hash: string | null; confirmed_at: Date | null }[]>`
        select u.id, l.password_hash, l.confirmed_at from auth.users u
        left join mbs_local.logins l on l.user_id = u.id
        where lower(u.email) = ${email.toLowerCase()}`
    )[0];

  return {
    kind: "local",

    async currentUser() {
      const id = readLocalSession(sessionKey, (await cookies()).get(LOCAL_SESSION_COOKIE)?.value);
      if (!id) return null;
      const [row] = await sql<
        { id: string; email: string }[]
      >`select id, email from auth.users where id = ${id}`;
      return row ? { id: row.id, email: row.email.toLowerCase() } : null;
    },

    async createLogin(email, password) {
      if (await userByEmail(email)) return { ok: false, reason: "exists" };
      const id = randomUUID();
      await sql`insert into auth.users (id, email) values (${id}, ${email.toLowerCase()})`;
      await sql`insert into mbs_local.logins (user_id, password_hash) values (${id}, ${await hashPassword(password)})`;
      return { ok: true, userId: id, tokenHash: await newToken(id, "signup") };
    },

    async linkToken(email, type) {
      const user = await userByEmail(email);
      return user ? newToken(user.id, type) : null;
    },

    async verify(tokenHash, type) {
      const [row] = await sql<{ user_id: string; email: string }[]>`
        update mbs_local.tokens t set used_at = now()
        from auth.users u
        where t.token_hash = ${tokenHash} and t.type = ${type} and t.used_at is null
          and t.expires_at > now() and u.id = t.user_id
        returning t.user_id, u.email`;
      if (!row) return null;
      // Opening a link sent to the address proves it (as on Supabase).
      await sql`insert into mbs_local.logins (user_id, confirmed_at) values (${row.user_id}, now())
                on conflict (user_id) do update set confirmed_at = coalesce(mbs_local.logins.confirmed_at, now())`;
      await setSession(row.user_id);
      return { id: row.user_id, email: row.email.toLowerCase() };
    },

    async signInWithPassword(email, password) {
      const user = await userByEmail(email);
      if (!user?.password_hash || !(await checkPassword(password, user.password_hash))) {
        return { ok: false, reason: "invalid" };
      }
      if (!user.confirmed_at) return { ok: false, reason: "unconfirmed" };
      await setSession(user.id);
      return { ok: true };
    },

    async updatePassword(password) {
      const user = await this.currentUser();
      if (!user) return false;
      await sql`insert into mbs_local.logins (user_id, password_hash, confirmed_at) values (${user.id}, ${await hashPassword(password)}, now())
                on conflict (user_id) do update set password_hash = excluded.password_hash`;
      return true;
    },

    async signOut() {
      (await cookies()).delete(LOCAL_SESSION_COOKIE);
    },

    async googleUrl() {
      return null;
    },

    async exchangeCode() {
      return null;
    },
  };
}
