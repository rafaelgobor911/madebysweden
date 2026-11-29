/**
 * Forum areas in the panel (plan 4.5: "ajustável no painel"): create, rename,
 * reorder, link to models, restrict to the team, deactivate. Areas with topics
 * are deactivated, never deleted.
 */
import type postgres from "postgres";

type Sql = postgres.Sql;

/** Addresses taken by forum pages (/forum/novo, /forum/busca, /forum/t/…). */
export const RESERVED_FORUM_SLUGS = new Set(["novo", "busca", "t", "imagens", "feed"]);

export class ForumAdminError extends Error {}

export interface ForumCategoryInput {
  id: string | null;
  sectionId: string;
  name: string;
  slug: string;
  description: string | null;
  modelIds: string[];
  staffOnly: boolean;
  active: boolean;
  sortOrder: number | null;
}

export async function listForumAdmin(sql: Sql) {
  const [sections, categories] = await Promise.all([
    sql<
      { id: string; name: string }[]
    >`select id, name from mbs.forum_sections order by sort_order`,
    sql<
      {
        id: string;
        sectionId: string;
        name: string;
        slug: string;
        description: string | null;
        modelIds: string[];
        staffOnly: boolean;
        active: boolean;
        sortOrder: number;
        topics: number;
      }[]
    >`
      select id, section_id as "sectionId", name, slug, description, model_ids as "modelIds",
        staff_only as "staffOnly", active, sort_order as "sortOrder",
        (select count(*)::int from mbs.forum_topics t where t.category_id = c.id) as topics
      from mbs.forum_categories c order by sort_order, name`,
  ]);
  return sections.map((s) => ({
    ...s,
    categories: categories.filter((c) => c.sectionId === s.id),
  }));
}

async function audit(sql: Sql, actor: string, action: string, id: string, after: unknown) {
  await sql`insert into mbs.audit_log (actor, action, entity, entity_id, after)
            values (${actor}, ${action}, 'forum_category', ${id}, ${after === null ? null : sql.json(after as never)})`;
}

export async function saveForumCategory(sql: Sql, data: ForumCategoryInput, actor: string) {
  if (RESERVED_FORUM_SLUGS.has(data.slug)) {
    throw new ForumAdminError("Esse endereço é usado por uma página do fórum. Escolha outro.");
  }
  const known = data.modelIds.length
    ? await sql<
        { id: string }[]
      >`select id from mbs.vehicle_models where id in ${sql(data.modelIds)}`
    : [];
  const modelIds = data.modelIds.filter((id) => known.some((k) => k.id === id));
  const values = {
    section_id: data.sectionId,
    name: data.name,
    slug: data.slug,
    description: data.description,
    model_ids: modelIds,
    staff_only: data.staffOnly,
    active: data.active,
  };
  const [row] = data.id
    ? await sql<{ id: string }[]>`
        update mbs.forum_categories set ${sql(values)},
          sort_order = coalesce(${data.sortOrder}, sort_order)
        where id = ${data.id} returning id`
    : await sql<{ id: string }[]>`
        insert into mbs.forum_categories ${sql({
          ...values,
          sort_order: data.sortOrder ?? 0,
        })}
        returning id`;
  if (!row) throw new ForumAdminError("Área não encontrada.");
  if (!data.id && data.sortOrder === null) {
    await sql`update mbs.forum_categories set sort_order = (select coalesce(max(sort_order), 0) + 1 from mbs.forum_categories)
              where id = ${row.id}`;
  }
  await audit(sql, actor, data.id ? "forum_category.update" : "forum_category.create", row.id, {
    ...data,
    modelIds,
  });
  return row.id;
}

/** Deletes an empty area; one with topics must be deactivated instead. */
export async function deleteForumCategory(sql: Sql, id: string, actor: string) {
  const [used] = await sql`select 1 from mbs.forum_topics where category_id = ${id} limit 1`;
  if (used) throw new ForumAdminError("A área tem tópicos: desative em vez de excluir.");
  await sql`delete from mbs.forum_categories where id = ${id}`;
  await audit(sql, actor, "forum_category.delete", id, null);
}
