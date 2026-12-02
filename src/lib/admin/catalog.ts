import type postgres from "postgres";

import { slugify } from "@/lib/content/body";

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

/** Editable parts of a model hub. The id is fixed: it is the URL and the link to the BMV (D-09). */
export async function updateModel(
  sql: Sql,
  id: string,
  data: {
    name: string;
    family: string;
    brazil: boolean;
    intro: string | null;
    engines: { name: string; fuel: string }[];
  },
  actor: string,
) {
  await sql`update mbs.vehicle_models set name = ${data.name}, family = ${data.family}, brazil = ${data.brazil},
              intro = ${data.intro}, engines_summary = ${sql.json(data.engines)} where id = ${id}`;
  await audit(sql, actor, "model.update", "model", id, data);
}

/**
 * A model that is not in the BMV taxonomy (a classic, say). It gets no link to
 * buymyvolvo.com.br (`in_bmv` false). Returns false when the id is taken.
 */
export async function createModel(
  sql: Sql,
  data: { id: string; name: string; family: string; brazil: boolean },
  actor: string,
): Promise<boolean> {
  const rows = await sql`
    insert into mbs.vehicle_models (id, name, family, brazil, in_bmv, sort_order)
    values (${data.id}, ${data.name}, ${data.family}, ${data.brazil}, false,
      (select coalesce(max(sort_order), 0) + 1 from mbs.vehicle_models))
    on conflict (id) do nothing returning id`;
  if (!rows.length) return false;
  await audit(sql, actor, "model.create", "model", data.id, data);
  return true;
}

export interface GenerationInput {
  id: string | null;
  name: string;
  yearStart: number;
  yearEnd: number | null;
  platform: string | null;
}

/** Adds (id null) or edits a generation of a model. New ids are `<model>-<name>`, made unique. */
export async function saveGeneration(
  sql: Sql,
  modelId: string,
  data: GenerationInput,
  actor: string,
) {
  if (data.id) {
    const rows = await sql`
      update mbs.vehicle_generations set name = ${data.name}, year_start = ${data.yearStart},
        year_end = ${data.yearEnd}, platform = ${data.platform}
      where id = ${data.id} and model_id = ${modelId} returning id`;
    if (rows.length) await audit(sql, actor, "generation.update", "generation", data.id, data);
    return data.id;
  }
  const base = slugify(`${modelId}-${data.name}`) || `${modelId}-geracao`;
  const taken = new Set(
    (
      await sql<{ id: string }[]>`
        select id from mbs.vehicle_generations where id = ${base} or id like ${`${base}-%`}`
    ).map((r) => r.id),
  );
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  await sql`insert into mbs.vehicle_generations (id, model_id, name, year_start, year_end, platform, sort_order)
            values (${id}, ${modelId}, ${data.name}, ${data.yearStart}, ${data.yearEnd}, ${data.platform},
              (select coalesce(max(sort_order), 0) + 1 from mbs.vehicle_generations where model_id = ${modelId}))`;
  await audit(sql, actor, "generation.create", "generation", id, { modelId, ...data, id });
  return id;
}

export async function deleteGeneration(sql: Sql, modelId: string, id: string, actor: string) {
  const rows = await sql`
    delete from mbs.vehicle_generations where id = ${id} and model_id = ${modelId} returning id`;
  if (rows.length) await audit(sql, actor, "generation.delete", "generation", id, null);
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

/** The team first, then members; `q` searches name, handle and e-mail. */
export async function listPeople(sql: Sql, q = ""): Promise<StaffRow[]> {
  const term = q.trim().toLowerCase().slice(0, 100);
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  return sql<StaffRow[]>`
    select id, handle, display_name as "displayName", email, role, created_at as "createdAt"
    from mbs.profiles
    where ${term} = '' or lower(display_name) like ${like} or handle like ${like}
       or lower(coalesce(email, '')) like ${like}
    order by (role = 'user'), role, display_name limit 300`;
}

export async function profileEmail(sql: Sql, id: string): Promise<string | null | undefined> {
  const [row] = await sql<
    { email: string | null }[]
  >`select email from mbs.profiles where id = ${id}`;
  return row ? row.email : undefined;
}

/** Changes one profile's role (the people table); false when the profile is gone. */
export async function setRoleById(sql: Sql, id: string, role: string, actor: string) {
  const [row] = await sql<{ email: string | null }[]>`
    update mbs.profiles set role = ${role} where id = ${id} returning email`;
  if (!row) return false;
  await audit(sql, actor, "profile.role", "profile", id, { email: row.email, role });
  return true;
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
