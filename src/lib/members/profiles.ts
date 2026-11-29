/**
 * Member profiles in mbs.profiles: found by login (or e-mail, for people the
 * panel knew before their first login), created at sign-up or on the first
 * visit of someone who already had a login (Buy My Volvo, Google).
 */
import type postgres from "postgres";

import type { AuthUser } from "@/lib/auth/backend";

import { LEGAL_VERSIONS } from "./rules";

type Sql = postgres.Sql | postgres.TransactionSql;

export interface MemberProfile {
  id: string;
  handle: string;
  displayName: string;
  email: string | null;
  role: string;
  city: string | null;
  uf: string | null;
  bio: string | null;
  avatarPhotoId: string | null;
  onboardedAt: Date | null;
  createdAt: Date;
}

const COLUMNS = `id, handle, display_name as "displayName", email, role, city, uf, bio,
  avatar_photo_id as "avatarPhotoId", onboarded_at as "onboardedAt", created_at as "createdAt"`;

export async function findMemberProfile(sql: Sql, user: AuthUser): Promise<MemberProfile | null> {
  const [row] = await sql<MemberProfile[]>`
    select ${sql.unsafe(COLUMNS)} from mbs.profiles
    where auth_user_id = ${user.id} or (auth_user_id is null and email = ${user.email})
    order by (auth_user_id is not null) desc limit 1`;
  if (row && !row.email)
    await sql`update mbs.profiles set email = ${user.email} where id = ${row.id}`;
  await sql`update mbs.profiles set auth_user_id = ${user.id} where id = ${row?.id ?? null} and auth_user_id is null`;
  return row ?? null;
}

export async function handleTaken(sql: Sql, handle: string, exceptId: string | null = null) {
  const [row] =
    await sql`select 1 from mbs.profiles where handle = ${handle} and id is distinct from ${exceptId}`;
  return Boolean(row);
}

async function acceptLegal(sql: Sql, profileId: string) {
  for (const [document, version] of Object.entries(LEGAL_VERSIONS)) {
    await sql`insert into mbs.terms_acceptances (profile_id, document, version)
              values (${profileId}, ${document}, ${version})`;
  }
  await sql`insert into mbs.email_preferences (profile_id) values (${profileId}) on conflict do nothing`;
}

export class HandleTakenError extends Error {}

/**
 * Creates (or completes) the member's profile with the accepted legal texts.
 * A profile the panel created earlier (staff) is completed, not duplicated.
 */
export async function onboardMember(
  sql: postgres.Sql,
  user: AuthUser,
  data: { name: string; handle: string },
): Promise<string> {
  try {
    return await sql.begin(async (tx) => {
      const existing = await findMemberProfile(tx, user);
      let id: string;
      if (existing) {
        if (existing.handle !== data.handle && (await handleTaken(tx, data.handle, existing.id))) {
          throw new HandleTakenError();
        }
        await tx`update mbs.profiles set handle = ${data.handle}, display_name = ${data.name}, onboarded_at = now()
                 where id = ${existing.id}`;
        id = existing.id;
      } else {
        const [row] = await tx<{ id: string }[]>`
          insert into mbs.profiles (auth_user_id, email, handle, display_name, onboarded_at)
          values (${user.id}, ${user.email}, ${data.handle}, ${data.name}, now())
          returning id`;
        id = row!.id;
      }
      await acceptLegal(tx, id);
      await tx`insert into mbs.audit_log (actor, action, entity, entity_id) values (${`member:${id}`}, 'account.onboard', 'profile', ${id})`;
      return id;
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new HandleTakenError();
    throw e;
  }
}
