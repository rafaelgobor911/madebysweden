import type postgres from "postgres";

type Sql = postgres.Sql;

/** Options for the editor: categories, tags and models (current families first). */
export async function listCatalog(sql: Sql) {
  const [categories, tags, models] = await Promise.all([
    sql<{ id: string; name: string; slug: string; description: string | null; posts: number }[]>`
      select c.id, c.name, c.slug, c.description, (select count(*)::int from mbs.posts p where p.category_id = c.id) as posts
      from mbs.categories c order by c.sort_order, c.name`,
    sql<{ id: string; name: string; slug: string; posts: number }[]>`
      select t.id, t.name, t.slug, (select count(*)::int from mbs.post_tags pt where pt.tag_id = t.id) as posts
      from mbs.tags t order by t.name`,
    sql<{ id: string; name: string; family: string }[]>`
      select id, name, family from mbs.vehicle_models where brazil
      order by array_position(array['atual', 'eletricos', '2000-2018', 'classicos'], family), sort_order`,
  ]);
  return { categories, tags, models };
}

async function audit(
  sql: Sql,
  actor: string,
  action: string,
  entity: string,
  id: string,
  after: unknown,
) {
  await sql`insert into mbs.audit_log (actor, action, entity, entity_id, after)
            values (${actor}, ${action}, ${entity}, ${id}, ${after === null ? null : sql.json(after as never)})`;
}

export async function upsertCategory(
  sql: Sql,
  data: { id: string | null; name: string; slug: string; description: string | null },
  actor: string,
) {
  const [row] = data.id
    ? await sql<
        { id: string }[]
      >`update mbs.categories set name = ${data.name}, slug = ${data.slug}, description = ${data.description}
                                  where id = ${data.id} returning id`
    : await sql<{ id: string }[]>`insert into mbs.categories (name, slug, description, sort_order)
                                  values (${data.name}, ${data.slug}, ${data.description}, (select coalesce(max(sort_order), 0) + 1 from mbs.categories))
                                  returning id`;
  await audit(
    sql,
    actor,
    data.id ? "category.update" : "category.create",
    "category",
    row!.id,
    data,
  );
  return row!.id;
}

export async function deleteCategory(sql: Sql, id: string, actor: string) {
  await sql`delete from mbs.categories where id = ${id}`;
  await audit(sql, actor, "category.delete", "category", id, null);
}

export async function upsertTag(
  sql: Sql,
  data: { id: string | null; name: string; slug: string },
  actor: string,
) {
  const [row] = data.id
    ? await sql<
        { id: string }[]
      >`update mbs.tags set name = ${data.name}, slug = ${data.slug} where id = ${data.id} returning id`
    : await sql<
        { id: string }[]
      >`insert into mbs.tags (name, slug) values (${data.name}, ${data.slug}) returning id`;
  await audit(sql, actor, data.id ? "tag.update" : "tag.create", "tag", row!.id, data);
  return row!.id;
}

export async function deleteTag(sql: Sql, id: string, actor: string) {
  await sql`delete from mbs.tags where id = ${id}`;
  await audit(sql, actor, "tag.delete", "tag", id, null);
}

export interface AdminModel {
  id: string;
  name: string;
  family: string;
  brazil: boolean;
  inBmv: boolean;
  intro: string | null;
  engines: { name: string; fuel: string }[];
  generations: {
    id: string;
    name: string;
    yearStart: number;
    yearEnd: number | null;
    platform: string | null;
  }[];
}

export async function getAdminModel(sql: Sql, id: string): Promise<AdminModel | null> {
  const [m] =
    await sql`select id, name, family, brazil, in_bmv, intro, engines_summary from mbs.vehicle_models where id = ${id}`;
  if (!m) return null;
  const gens = await sql<AdminModel["generations"]>`
    select id, name, year_start as "yearStart", year_end as "yearEnd", platform
    from mbs.vehicle_generations where model_id = ${id} order by sort_order`;
  return {
    id: m.id,
    name: m.name,
    family: m.family,
    brazil: m.brazil,
    inBmv: m.in_bmv,
    intro: m.intro,
    engines: m.engines_summary,
    generations: gens,
  };
}

/** Editable parts of a model hub (ids and generations come from the BMV taxonomy, D-09). */
export async function updateModel(
  sql: Sql,
  id: string,
  data: {
    name: string;
    family: string;
    intro: string | null;
    engines: { name: string; fuel: string }[];
  },
  actor: string,
) {
  await sql`update mbs.vehicle_models set name = ${data.name}, family = ${data.family}, intro = ${data.intro},
              engines_summary = ${sql.json(data.engines)} where id = ${id}`;
  await audit(sql, actor, "model.update", "model", id, data);
}

export async function getSetting<T>(sql: Sql, key: string, fallback: T): Promise<T> {
  const [row] = await sql<{ value: T }[]>`select value from mbs.app_settings where key = ${key}`;
  return row ? row.value : fallback;
}

export async function setSetting(sql: Sql, key: string, value: unknown, actor: string) {
  await sql`insert into mbs.app_settings (key, value, updated_at) values (${key}, ${sql.json(value as never)}, now())
            on conflict (key) do update set value = excluded.value, updated_at = now()`;
  await audit(sql, actor, "setting.update", "setting", key, { value });
}

export interface StaffRow {
  id: string;
  handle: string;
  displayName: string;
  email: string | null;
  role: string;
  createdAt: Date;
}

export async function listPeople(sql: Sql): Promise<StaffRow[]> {
  return sql<StaffRow[]>`
    select id, handle, display_name as "displayName", email, role, created_at as "createdAt"
    from mbs.profiles order by (role = 'user'), role, display_name limit 300`;
}

/** Gives a role to an e-mail: an existing profile, or one waiting for that person's first login. */
export async function setRoleByEmail(sql: Sql, email: string, role: string, actor: string) {
  const normalized = email.trim().toLowerCase();
  const [existing] = await sql<
    { id: string }[]
  >`select id from mbs.profiles where email = ${normalized}`;
  let id = existing?.id;
  if (id) {
    await sql`update mbs.profiles set role = ${role} where id = ${id}`;
  } else {
    const base =
      normalized
        .split("@")[0]!
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, "")
        .replace(/^[^a-z0-9]+/, "")
        .slice(0, 24) || "pessoa";
    for (let i = 0; i < 50 && !id; i++) {
      const handle = i === 0 ? base : `${base}${i + 1}`;
      const [row] = await sql<{ id: string }[]>`
        insert into mbs.profiles (email, handle, display_name, role) values (${normalized}, ${handle}, ${base}, ${role})
        on conflict (handle) do nothing returning id`;
      id = row?.id;
    }
  }
  if (!id) throw new Error("Could not create the profile");
  await audit(sql, actor, "profile.role", "profile", id, { email: normalized, role });
  return id;
}
