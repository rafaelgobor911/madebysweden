import "server-only";

import { effectiveRole, type Role } from "@/lib/admin/access";
import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";
import { pendingLegal } from "@/lib/members/privacy";
import { currentMember } from "@/lib/members/session";

import type { ForumActor } from "./rules";

/**
 * The signed-in member as a forum actor (with the team role from ADMIN_EMAILS
 * or the profile), or null when signed out or not onboarded.
 */
export async function forumViewer(): Promise<ForumActor | null> {
  const member = await currentMember();
  if (!member?.profile?.onboardedAt) return null;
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
