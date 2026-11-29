import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import type { AuthUser } from "@/lib/auth/backend";
import { authBackend } from "@/lib/auth";
import { db } from "@/lib/db/client";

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

/** Pages of the account area: signed in and onboarded, or off to the right step. */
export async function requireMember(path: string): Promise<Member & { profile: MemberProfile }> {
  const member = await currentMember();
  if (!member) redirect(`/entrar?next=${encodeURIComponent(path)}`);
  if (!member.profile?.onboardedAt) redirect(`/conta/bem-vindo?next=${encodeURIComponent(path)}`);
  return member as Member & { profile: MemberProfile };
}

/** The visitor's IP as the hosting reports it (only ever stored hashed). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}
