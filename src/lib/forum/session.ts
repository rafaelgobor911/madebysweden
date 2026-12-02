import "server-only";

import { effectiveRole, type Role } from "@/lib/admin/access";
import { syncAdminRole } from "@/lib/admin/profiles";
import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";
import { pendingLegal } from "@/lib/members/privacy";
import { currentMember } from "@/lib/members/session";

import type { ForumActor } from "./rules";
import { type Gate, memberGate } from "./standing";

/**
 * The signed-in member as a forum actor (with the team role from ADMIN_EMAILS
 * or the profile), or null when signed out or not onboarded.
 */
export async function forumViewer(): Promise<ForumActor | null> {
  const member = await currentMember();
  if (!member?.profile?.onboardedAt) return null;
  await syncAdminRole(db(), member.profile, member.user.email, serverEnv().ADMIN_EMAILS);
  return {
    profileId: member.profile.id,
    handle: member.profile.handle,
    role: effectiveRole(member.user.email, serverEnv().ADMIN_EMAILS, member.profile.role as Role),
  };
}

/** For writes: also requires the current legal texts to be accepted. */
export async function forumWriter(): Promise<ForumActor | null> {
  const viewer = await forumViewer();
  if (!viewer) return null;
  if ((await pendingLegal(db(), viewer.profileId)).length) return null;
  return viewer;
}

/**
 * Where the viewer stands before writing: the gate (level, review, first post),
 * or the sanction message when they can't write.
 */
export async function viewerGate(
  viewer: ForumActor | null,
): Promise<{ gate: Gate | null; blocked: string | null }> {
  if (!viewer) return { gate: null, blocked: null };
  try {
    return { gate: await memberGate(db(), viewer, Error), blocked: null };
  } catch (e) {
    return { gate: null, blocked: e instanceof Error ? e.message : "Sua conta não pode publicar." };
  }
}
