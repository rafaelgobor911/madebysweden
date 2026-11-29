import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import type { AuthUser } from "@/lib/auth/backend";
import { authBackend } from "@/lib/auth";
import { db } from "@/lib/db/client";

import { pendingLegal } from "./privacy";
import { findMemberProfile, type MemberProfile } from "./profiles";

export interface Member {
  user: AuthUser;
  /** null (or not onboarded) until the member picks a handle and accepts the terms. */
  profile: MemberProfile | null;
}

/** The signed-in member of this request (once per request), or null. */
export const currentMember = cache(async function currentMember(): Promise<Member | null> {
  await connection();
  const backend = authBackend();
  if (!backend) return null;
  const user = await backend.currentUser();
  if (!user) return null;
  return { user, profile: await findMemberProfile(db(), user) };
});

/**
 * Pages of the account area: signed in, onboarded and with the current legal
 * texts accepted, or off to the right step.
 */
export async function requireMember(
  path: string,
  options: { legal?: boolean } = {},
): Promise<Member & { profile: MemberProfile }> {
  const member = await currentMember();
  const next = encodeURIComponent(path);
  if (!member) redirect(`/entrar?next=${next}`);
  if (!member.profile?.onboardedAt) redirect(`/conta/bem-vindo?next=${next}`);
  if (options.legal !== false && (await pendingLegal(db(), member.profile.id)).length) {
    redirect(`/conta/termos?next=${next}`);
  }
  return member as Member & { profile: MemberProfile };
}

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/** The visitor's IP as the hosting reports it (only ever stored hashed); null locally. */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || null;
  return ip && !LOOPBACK.has(ip) ? ip : null;
}
