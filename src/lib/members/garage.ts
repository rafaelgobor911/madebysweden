/**
 * What a member edits: profile, photos (avatar and garage) and the garage.
 * Every function takes the member's own profile id: nobody edits someone else's.
 */
import { randomUUID } from "node:crypto";

import type postgres from "postgres";

import type { ProcessedImage } from "@/lib/media/process";
import type { MediaStorage } from "@/lib/media/storage";
import { FAMILY_LABEL } from "@/lib/taxonomy/extra";

type Sql = postgres.Sql;

export const GARAGE_PHOTOS_MAX = 6;
export const GARAGE_VEHICLES_MAX = 20;
/** Images a member can upload to the forum in 24 hours (plan 4.5: a limit per user). */
export const FORUM_PHOTOS_PER_DAY = 30;

export const UFS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

export class LimitError extends Error {}

async function audit(sql: Sql, profileId: string, action: string, entityId: string) {
  await sql`insert into mbs.audit_log (actor, action, entity, entity_id)
            values (${`member:${profileId}`}, ${action}, 'member', ${entityId})`;
}

// --- Profile ----------------------------------------------------------------------

export async function updateProfile(
  sql: Sql,
  profileId: string,
  data: {
    name: string;
    handle: string;
    city: string | null;
    uf: string | null;
    bio: string | null;
  },
): Promise<"ok" | "handle-taken"> {
  try {
    await sql`update mbs.profiles set display_name = ${data.name}, handle = ${data.handle},
                city = ${data.city}, uf = ${data.uf}, bio = ${data.bio}
              where id = ${profileId}`;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return "handle-taken";
    throw e;
  }
  await audit(sql, profileId, "profile.update", profileId);
  return "ok";
}

// --- Photos -----------------------------------------------------------------------

export interface MemberPhoto {
  id: string;
  variants: { w: number; format: "webp" | "avif"; path: string }[];
  width: number;
  height: number;
  alt: string;
  vehicleId: string | null;
}

const photoPaths = (variants: { path: string }[]) => variants.map((v) => v.path);

/** Stores a processed image as the member's avatar (replacing the old one) or a garage photo. */
export async function addMemberPhoto(
  sql: Sql,
  storage: MediaStorage,
  profileId: string,
  image: ProcessedImage,
  target:
    | { kind: "avatar" }
    | { kind: "garage"; vehicleId: string; alt: string }
    | { kind: "forum"; alt: string }
    | { kind: "part"; alt: string },
  now = new Date(),
): Promise<string> {
  if (target.kind === "forum" || target.kind === "part") {
    const [{ n } = { n: 0 }] = await sql<{ n: number }[]>`
      select count(*)::int as n from mbs.member_photos
      where profile_id = ${profileId} and kind = ${target.kind} and created_at > ${now} - interval '1 day'`;
    if (n >= FORUM_PHOTOS_PER_DAY) {
      throw new LimitError(
        `Você enviou ${FORUM_PHOTOS_PER_DAY} imagens nas últimas 24 horas. Tente de novo amanhã.`,
      );
    }
  }
  if (target.kind === "garage") {
    const [vehicle] =
      await sql`select 1 from mbs.garage_vehicles where id = ${target.vehicleId} and profile_id = ${profileId}`;
    if (!vehicle) throw new LimitError("Carro não encontrado na sua garagem.");
    const [{ n } = { n: 0 }] = await sql<{ n: number }[]>`
      select count(*)::int as n from mbs.member_photos where vehicle_id = ${target.vehicleId}`;
    if (n >= GARAGE_PHOTOS_MAX)
      throw new LimitError(`Cada carro pode ter até ${GARAGE_PHOTOS_MAX} fotos.`);
  }
  const id = randomUUID();
  const key = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${id}`;
  const variants = [];
  for (const v of image.variants) {
    const objectPath = `${key}-${v.w}.${v.format}`;
    await storage.put(objectPath, v.data, `image/${v.format}`);
    variants.push({ w: v.w, format: v.format, path: objectPath });
  }
  const vehicleId = target.kind === "garage" ? target.vehicleId : null;
  const alt = target.kind === "avatar" ? "" : target.alt;
  await sql`
    insert into mbs.member_photos (id, profile_id, kind, vehicle_id, storage_key, width, height, variants, alt, sort_order)
    values (${id}, ${profileId}, ${target.kind}, ${vehicleId}, ${key}, ${image.width}, ${image.height},
      ${sql.json(variants)}, ${alt},
      (select coalesce(max(sort_order), 0) + 1 from mbs.member_photos where profile_id = ${profileId}))`;
  if (target.kind === "avatar") {
    const old = await sql<{ id: string; variants: { path: string }[] }[]>`
      select id, variants from mbs.member_photos where profile_id = ${profileId} and kind = 'avatar' and id <> ${id}`;
    await sql`update mbs.profiles set avatar_photo_id = ${id} where id = ${profileId}`;
    if (old.length) {
      await sql`delete from mbs.member_photos where id in ${sql(old.map((o) => o.id))}`;
      await storage.remove?.(old.flatMap((o) => photoPaths(o.variants))).catch(() => {});
    }
  }
  await audit(sql, profileId, `photo.add.${target.kind}`, id);
  return id;
}

export async function removeMemberPhoto(
  sql: Sql,
  storage: MediaStorage | null,
  profileId: string,
  photoId: string,
) {
  const [photo] = await sql<{ variants: { path: string }[] }[]>`
    delete from mbs.member_photos where id = ${photoId} and profile_id = ${profileId} returning variants`;
  if (!photo) return;
  await storage?.remove?.(photoPaths(photo.variants)).catch(() => {});
  await audit(sql, profileId, "photo.remove", photoId);
}

// --- Garage -----------------------------------------------------------------------

export interface GarageInput {
  modelId: string;
  year: number;
  version: string | null;
  color: string | null;
  km: number | null;
  ownership: "own" | "owned";
  isPrimary: boolean;
}

export interface GarageVehicle extends GarageInput {
  id: string;
  modelName: string;
  generationName: string | null;
  photos: MemberPhoto[];
}

/** The generation whose years include `year` (null when none or ambiguous). */
async function generationFor(sql: Sql, modelId: string, year: number): Promise<string | null> {
  const rows = await sql<{ id: string }[]>`
    select id from mbs.vehicle_generations
    where model_id = ${modelId} and year_start <= ${year} and (year_end is null or year_end >= ${year})`;
  return rows.length === 1 ? rows[0]!.id : null;
}

export async function saveVehicle(
  sql: Sql,
  profileId: string,
  id: string | null,
  data: GarageInput,
): Promise<string> {
  return sql.begin(async (tx) => {
    if (!id) {
      const [{ n } = { n: 0 }] = await tx<{ n: number }[]>`
        select count(*)::int as n from mbs.garage_vehicles where profile_id = ${profileId}`;
      if (n >= GARAGE_VEHICLES_MAX)
        throw new LimitError(`A garagem comporta até ${GARAGE_VEHICLES_MAX} carros.`);
    }
    // The first car of the garage is the main one; only one main car per member.
    const [{ n: count } = { n: 0 }] = await tx<{ n: number }[]>`
      select count(*)::int as n from mbs.garage_vehicles where profile_id = ${profileId} and id is distinct from ${id}`;
    const isPrimary = data.isPrimary || count === 0;
    if (isPrimary) {
      await tx`update mbs.garage_vehicles set is_primary = false where profile_id = ${profileId} and id is distinct from ${id}`;
    }
    const generationId = await generationFor(tx as unknown as Sql, data.modelId, data.year);
    const [row] = id
      ? await tx<{ id: string }[]>`
          update mbs.garage_vehicles set model_id = ${data.modelId}, generation_id = ${generationId},
            year = ${data.year}, version = ${data.version}, color = ${data.color}, km = ${data.km},
            ownership = ${data.ownership}, is_primary = ${isPrimary}
          where id = ${id} and profile_id = ${profileId} returning id`
      : await tx<{ id: string }[]>`
          insert into mbs.garage_vehicles (profile_id, model_id, generation_id, year, version, color, km, ownership, is_primary, sort_order)
          values (${profileId}, ${data.modelId}, ${generationId}, ${data.year}, ${data.version}, ${data.color},
            ${data.km}, ${data.ownership}, ${isPrimary},
            (select coalesce(max(sort_order), 0) + 1 from mbs.garage_vehicles where profile_id = ${profileId}))
          returning id`;
    if (!row) throw new LimitError("Carro não encontrado na sua garagem.");
    await tx`insert into mbs.audit_log (actor, action, entity, entity_id)
             values (${`member:${profileId}`}, ${id ? "garage.update" : "garage.add"}, 'member', ${row.id})`;
    return row.id;
  });
}

export async function deleteVehicle(
  sql: Sql,
  storage: MediaStorage | null,
  profileId: string,
  id: string,
) {
  const photos = await sql<{ variants: { path: string }[] }[]>`
    select variants from mbs.member_photos where vehicle_id = ${id} and profile_id = ${profileId}`;
  const [row] = await sql<{ is_primary: boolean }[]>`
    delete from mbs.garage_vehicles where id = ${id} and profile_id = ${profileId} returning is_primary`;
  if (!row) return;
  await storage?.remove?.(photos.flatMap((p) => photoPaths(p.variants))).catch(() => {});
  if (row.is_primary) {
    // Another car (the newest one still owned) becomes the main one.
    await sql`update mbs.garage_vehicles set is_primary = true where id = (
      select id from mbs.garage_vehicles where profile_id = ${profileId}
      order by (ownership = 'own') desc, year desc limit 1)`;
  }
  await audit(sql, profileId, "garage.delete", id);
}

/** A member's garage with photos (own view and public profile alike). */
export async function listGarage(
  sql: Sql | postgres.TransactionSql,
  profileId: string,
): Promise<GarageVehicle[]> {
  const vehicles = await sql<Omit<GarageVehicle, "photos">[]>`
    select g.id, g.model_id as "modelId", m.name as "modelName", gen.name as "generationName",
      g.year, g.version, g.color, g.km, g.ownership, g.is_primary as "isPrimary"
    from mbs.garage_vehicles g
    join mbs.vehicle_models m on m.id = g.model_id
    left join mbs.vehicle_generations gen on gen.id = g.generation_id
    where g.profile_id = ${profileId}
    order by g.is_primary desc, (g.ownership = 'own') desc, g.sort_order`;
  if (!vehicles.length) return [];
  const photos = await sql<MemberPhoto[]>`
    select id, variants, width, height, alt, vehicle_id as "vehicleId" from mbs.member_photos
    where kind = 'garage' and vehicle_id in ${sql(vehicles.map((v) => v.id))} order by sort_order`;
  return vehicles.map((v) => ({ ...v, photos: photos.filter((p) => p.vehicleId === v.id) }));
}

/** "XC60 T8 2022": the car shown next to the member's name. */
export const vehicleLabel = (v: { modelName: string; version: string | null; year: number }) =>
  [v.modelName, v.version, v.year].filter(Boolean).join(" ");

/** Models grouped by family for the selects (garage, forum topic). */
export async function modelGroups(sql: Sql) {
  const order = ["atual", "eletricos", "2000-2018", "classicos"] as const;
  const models = await sql<{ id: string; name: string; family: string }[]>`
    select id, name, family from mbs.vehicle_models where parent_id is null order by sort_order`;
  return order
    .map((family) => ({
      family: FAMILY_LABEL[family],
      items: models.filter((m) => m.family === family).map(({ id, name }) => ({ id, name })),
    }))
    .filter((g) => g.items.length);
}
