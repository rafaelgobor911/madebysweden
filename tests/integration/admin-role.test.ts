import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { listPeople, setRoleById } from "@/lib/admin/catalog";
import { syncAdminRole } from "@/lib/admin/profiles";

// People in ADMIN_EMAILS show as administrators in their profile too (asked by
// Rafa on 02/12/2026), and the people table changes one profile's role.

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("roles in the people table", () => {
  let sql: postgres.Sql;
  let id = "";

  beforeAll(async () => {
    sql = postgres(url!, { max: 1, onnotice: () => {} });
    await sql`delete from mbs.profiles where handle = 'dono.do.site'`;
    const [row] = await sql<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, email)
      values ('dono.do.site', 'Dono do Site', 'user', 'dono@example.com') returning id`;
    id = row!.id;
  });

  afterAll(async () => {
    await sql`delete from mbs.profiles where handle = 'dono.do.site'`;
    await sql.end();
  });

  it("promotes a profile in ADMIN_EMAILS once, with an audit entry, and nobody else", async () => {
    expect(
      await syncAdminRole(sql, { id, role: "user" }, "outra@example.com", ["dono@example.com"]),
    ).toBe(false);
    expect(
      await syncAdminRole(sql, { id, role: "user" }, "Dono@Example.com", ["dono@example.com"]),
    ).toBe(true);
    const [row] = await sql<{ role: string }[]>`select role from mbs.profiles where id = ${id}`;
    expect(row!.role).toBe("admin");
    expect(
      await syncAdminRole(sql, { id, role: "admin" }, "dono@example.com", ["dono@example.com"]),
    ).toBe(false);
    const [log] = await sql<{ n: number }[]>`
      select count(*)::int as n from mbs.audit_log
      where entity_id = ${id} and action = 'profile.role' and actor = 'system:admin-emails'`;
    expect(log!.n).toBe(1);
  });

  it("finds people by name, handle or e-mail and changes one role", async () => {
    expect((await listPeople(sql, "Dono do")).map((p) => p.handle)).toContain("dono.do.site");
    expect((await listPeople(sql, "dono@exa")).map((p) => p.handle)).toContain("dono.do.site");
    expect((await listPeople(sql, "100%_nada")).length).toBe(0);
    expect(await setRoleById(sql, id, "editor", "staff:teste@example.com")).toBe(true);
    const [row] = await sql<{ role: string }[]>`select role from mbs.profiles where id = ${id}`;
    expect(row!.role).toBe("editor");
    expect(await setRoleById(sql, "00000000-0000-0000-0000-000000000000", "editor", "x")).toBe(
      false,
    );
  });
});
