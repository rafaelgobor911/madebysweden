import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { db } from "@/lib/db/client";
import { publicEnv } from "@/lib/env/public";
import { serverEnv } from "@/lib/env/server";

import {
  type Area,
  canAccess,
  effectiveRole,
  readTestSession,
  type Role,
  TEST_SESSION_COOKIE,
  testLoginEmail,
} from "./access";
import { ensureProfile, syncAdminRole } from "./profiles";
import { supabaseConfigured, supabaseServer } from "./supabase";

export interface Staff {
  profileId: string;
  email: string;
  name: string;
  handle: string;
  role: Role;
  via: "supabase" | "test";
}

/** The test login's e-mail when it is enabled here, else null. */
export function enabledTestLogin(): string | null {
  const env = serverEnv();
  return testLoginEmail({ ...env, demoMode: publicEnv.NEXT_PUBLIC_DEMO_MODE });
}

/** E-mail of the signed-in person (validated with the Auth server), or null. */
async function signedIn(): Promise<{
  email: string;
  authUserId: string | null;
  name: string | null;
  via: Staff["via"];
} | null> {
  const env = serverEnv();
  const testEmail = enabledTestLogin();
  if (testEmail && env.HASH_SALT) {
    const email = readTestSession(env.HASH_SALT, (await cookies()).get(TEST_SESSION_COOKIE)?.value);
    if (email === testEmail)
      return { email, authUserId: null, name: "Admin de teste", via: "test" };
  }
  if (supabaseConfigured()) {
    try {
      const { data } = await (await supabaseServer()).auth.getUser();
      const user = data.user;
      if (user?.email) {
        const meta = user.user_metadata as { full_name?: string; name?: string } | undefined;
        return {
          email: user.email.toLowerCase(),
          authUserId: user.id,
          name: meta?.full_name ?? meta?.name ?? null,
          via: "supabase",
        };
      }
    } catch {
      // Auth server unreachable: treated as signed out.
    }
  }
  return null;
}

/** The signed-in staff member (any role but "user"), or null. Once per request (layout and page share it). */
export const currentStaff = cache(async function currentStaff(): Promise<Staff | null> {
  // Request time only: the session check reads cookies, the clock and the Auth server.
  await connection();
  const session = await signedIn();
  if (!session) return null;
  const profile = await ensureProfile(db(), session);
  if (session.via !== "test") {
    await syncAdminRole(db(), profile, session.email, serverEnv().ADMIN_EMAILS);
  }
  // The test login exists only for review (demo mode, never production): it is
  // always an administrator, so staging needs no extra ADMIN_EMAILS entry.
  const role =
    session.via === "test"
      ? "admin"
      : effectiveRole(session.email, serverEnv().ADMIN_EMAILS, profile.role);
  if (role === "user") return null;
  return {
    profileId: profile.id,
    email: session.email,
    name: profile.displayName,
    handle: profile.handle,
    role,
    via: session.via,
  };
});

/** Use at the top of every admin page and Server Action (never trust the layout alone). */
export async function requireStaff(area: Area = "dashboard"): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) redirect("/admin/entrar");
  if (!canAccess(staff.role, area)) redirect("/admin?erro=sem-permissao");
  return staff;
}

/** E-mail of a signed-in person who is not staff (to explain why access was denied). */
export async function deniedEmail(): Promise<string | null> {
  await connection();
  const session = await signedIn();
  if (!session) return null;
  return (await currentStaff()) ? null : session.email;
}

/** Actor recorded in audit_log. */
export const actorOf = (staff: Staff) => `staff:${staff.email}`;
