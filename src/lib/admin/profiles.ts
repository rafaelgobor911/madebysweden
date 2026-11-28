import type postgres from "postgres";

import type { Role } from "./access";

type Sql = postgres.Sql | postgres.TransactionSql;

export interface StaffProfile {
  id: string;
  email: string | null;
  handle: string;
  displayName: string;
  role: Role;
}

const handleBase = (email: string) =>
  email
    .split("@")[0]!
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/^[^a-z0-9]+/, "")
    .slice(0, 24) || "pessoa";

/**
 * Finds the profile of a signed-in person (by auth user, then by e-mail, for
 * people invited by e-mail before their first login) or creates it.
 */
export async function ensureProfile(
  sql: Sql,
  input: { email: string; authUserId: string | null; name?: string | null },
): Promise<StaffProfile> {
  const email = input.email.toLowerCase();
  const found = await sql<StaffProfile[]>`
    select id, email, handle, display_name as "displayName", role from mbs.profiles
    where (${input.authUserId}::uuid is not null and auth_user_id = ${input.authUserId}) or email = ${email}
    order by (auth_user_id is not null) desc limit 1`;
  if (found[0]) {
    if (input.authUserId) {
      await sql`update mbs.profiles set auth_user_id = coalesce(auth_user_id, ${input.authUserId}), email = coalesce(email, ${email})
                where id = ${found[0].id}`;
    }
    return found[0];
  }
  const base = handleBase(email);
  for (let i = 0; i < 50; i++) {
    const handle = i === 0 ? base : `${base}${i + 1}`;
    const [row] = await sql<StaffProfile[]>`
      insert into mbs.profiles (auth_user_id, email, handle, display_name)
      values (${input.authUserId}, ${email}, ${handle}, ${input.name?.trim() || base})
      on conflict do nothing
      returning id, email, handle, display_name as "displayName", role`;
    if (row) return row;
    // Another request may have created this person's profile in the meantime.
    const [concurrent] = await sql<StaffProfile[]>`
      select id, email, handle, display_name as "displayName", role from mbs.profiles where email = ${email}`;
    if (concurrent) return concurrent;
  }
  throw new Error("Could not pick a unique handle");
}
