/**
 * Cars for sale on Buy My Volvo, read as anon through the Supabase REST API of
 * the BMV project (D-08, D-102): the same RLS and the same columns its public
 * pages use, so nothing changes on the BMV side. This file is the contract:
 * the query, the shape of a row and how a row becomes a card. Pure (no fetch),
 * so the contract test can run it against a fixture and against the live API.
 */
import { z } from "zod";

import { MODELS } from "@/lib/taxonomy/bmv-data";

/** Columns anon can read on public.listings (BMV migrations, rls.sql and later grants). */
export const LISTING_SELECT = [
  "id",
  "slug",
  "model_id",
  "year_fab",
  "year_model",
  "km",
  "price_cents",
  "city",
  "uf",
  "is_featured",
  "first_seen_at",
  "model:vehicle_models(name)",
  "engine:vehicle_engines(name)",
  "trim:vehicle_trims(name)",
  "photos:listing_photos(storage_path,width,height,position)",
].join(",");

/** PostgREST query string: active cars, featured first, then the newest (as on the BMV home). */
export function listingsQuery(options: { modelIds?: string[]; limit: number }): string {
  const params = new URLSearchParams({
    select: LISTING_SELECT,
    status: "eq.active",
    order: "is_featured.desc,first_seen_at.desc,id.asc",
    limit: String(options.limit),
    "photos.order": "position.asc,id.asc",
    "photos.limit": "1",
  });
  const ids = (options.modelIds ?? []).filter((id) => /^[a-z0-9-]+$/.test(id));
  if (ids.length) params.set("model_id", `in.(${ids.join(",")})`);
  return params.toString();
}

/** The hub's model and its variants (V40 → V40 Cross Country), as BMV's search does. */
export const bmvModelIds = (modelId: string) => [
  modelId,
  ...MODELS.filter((m) => m.parentId === modelId).map((m) => m.id),
];

const named = z.object({ name: z.string() }).nullable();

export const listingRowSchema = z.object({
  id: z.string(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  model_id: z.string(),
  year_fab: z.number().int().nullable(),
  year_model: z.number().int().nullable(),
  km: z.number().int().nullable(),
  // bigint: PostgREST sends it as a number
  price_cents: z.union([z.number(), z.string()]).nullable(),
  city: z.string().nullable(),
  uf: z.string().nullable(),
  is_featured: z.boolean(),
  first_seen_at: z.string(),
  model: named,
  engine: named,
  trim: named,
  photos: z
    .array(
      z.object({
        storage_path: z.string(),
        width: z.number().nullable(),
        height: z.number().nullable(),
        position: z.number(),
      }),
    )
    .default([]),
});
export type ListingRow = z.infer<typeof listingRowSchema>;

export interface BmvCar {
  id: string;
  /** "Volvo XC60 T8 Inscription" (BMV's listingTitle) */
  title: string;
  /** "2019/2020" */
  years: string;
  /** "61.000 km" */
  km: string;
  /** "R$ 219.900" */
  price: string;
  /** "Campinas/SP" */
  place: string;
  modelId: string;
  /** "XC60": the plate when there is no photo */
  modelName: string;
  /** The listing on buymyvolvo.com.br */
  url: string;
  photo: { src: string; srcSet: string; width: number; height: number } | null;
}

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
const integer = new Intl.NumberFormat("pt-BR");

export const carPrice = (cents: number | null) =>
  cents === null ? "Preço não informado" : brl.format(Math.round(cents / 100));
export const carKm = (km: number | null) =>
  km === null ? "km não informado" : `${integer.format(km)} km`;
export function carYears(fab: number | null, model: number | null) {
  if (fab && model && fab !== model) return `${fab}/${model}`;
  return String(model ?? fab ?? "Ano não informado");
}
export function carPlace(city: string | null, uf: string | null) {
  if (city && uf) return `${city}/${uf}`;
  return city ?? uf ?? "Local não informado";
}

/** "<listing uuid>/<photo uuid>": the only storage paths BMV writes (SAFE_OBJECT_PATH there). */
const STORAGE_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}$/;

export function toCar(row: ListingRow, base: { supabaseUrl: string; bmvUrl: string }): BmvCar {
  const title = [row.model?.name ?? row.model_id, row.engine?.name, row.trim?.name]
    .filter(Boolean)
    .join(" ");
  const cover = row.photos.find((p) => STORAGE_PATH.test(p.storage_path));
  const photoUrl = (size: 640 | 1600) =>
    `${base.supabaseUrl}/storage/v1/object/public/listing-photos/${cover!.storage_path}-${size}.webp`;
  return {
    id: row.id,
    title: `Volvo ${title}`,
    years: carYears(row.year_fab, row.year_model),
    km: carKm(row.km),
    price: carPrice(row.price_cents === null ? null : Number(row.price_cents)),
    place: carPlace(row.city, row.uf),
    modelId: row.model_id,
    modelName: row.model?.name ?? row.model_id.toUpperCase(),
    url: `${base.bmvUrl}/anuncio/${row.slug}`,
    photo: cover
      ? {
          src: photoUrl(640),
          srcSet: `${photoUrl(640)} 640w, ${photoUrl(1600)} 1600w`,
          width: cover.width ?? 1600,
          height: cover.height ?? 1200,
        }
      : null,
  };
}

/** Rows that do not match the contract are dropped (the contract test fails loudly instead). */
export function parseListings(json: unknown, base: { supabaseUrl: string; bmvUrl: string }) {
  if (!Array.isArray(json)) throw new Error("BMV: unexpected response (not a list)");
  return json.flatMap((item) => {
    const row = listingRowSchema.safeParse(item);
    return row.success ? [toCar(row.data, base)] : [];
  });
}

/** Total from PostgREST's Content-Range ("0-2/12", "*\/0"). */
export function totalFromRange(range: string | null): number | null {
  const total = range?.split("/")[1];
  return total && /^\d+$/.test(total) ? Number(total) : null;
}
