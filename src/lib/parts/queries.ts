import "server-only";

/**
 * Public reads of the parts classifieds, as anon (RLS: only active and sold ads,
 * never the contact). The seller and the team also see their pending, expired
 * and removed ads. Not cached: listings change with every ad.
 */
import { connection } from "next/server";

import { asAnon, db, type Tx } from "@/lib/db/client";
import { levelFor } from "@/lib/forum/levels";
import type { MemberPhoto } from "@/lib/members/garage";

import { type Condition, type PartStatus, partPath } from "./rules";

export interface PartFit {
  modelId: string;
  name: string;
  yearFrom: number | null;
  yearTo: number | null;
}

export interface PartPhoto {
  id: string;
  width: number;
  height: number;
  variants: MemberPhoto["variants"];
  alt: string;
}

export interface PartSummary {
  id: string;
  number: number;
  slug: string;
  path: string;
  title: string;
  category: { id: string; name: string };
  condition: Condition;
  priceCents: number | null;
  city: string;
  uf: string;
  status: PartStatus;
  fits: PartFit[];
  cover: PartPhoto | null;
  createdAt: Date;
  expiresAt: Date;
}

export interface PartDetail extends PartSummary {
  description: string;
  partNumber: string | null;
  soldAt: Date | null;
  photos: PartPhoto[];
  seller: {
    id: string;
    handle: string;
    name: string;
    avatar: MemberPhoto | null;
    car: string | null;
    since: Date;
    reputation: number;
    level: string;
  };
  viewsCount: number;
}

type Row = Record<string, unknown>;

const COLUMNS = (tx: Tx) => tx`
  l.id, l.number, l.slug, l.title, l.category_id, c.name as category_name, l.condition, l.price_cents,
  l.city, l.uf, l.status, l.created_at, l.expires_at,
  coalesce((select json_agg(json_build_object('modelId', f.model_id, 'name', m.name,
      'yearFrom', f.year_from, 'yearTo', f.year_to) order by m.sort_order)
    from mbs.part_listing_models f join mbs.vehicle_models m on m.id = f.model_id
    where f.listing_id = l.id), '[]') as fits,
  (select row_to_json(ph) from (select id, width, height, variants, alt from mbs.member_photos
     where part_listing_id = l.id order by sort_order limit 1) ph) as cover`;

const toSummary = (r: Row): PartSummary => ({
  id: r.id as string,
  number: r.number as number,
  slug: r.slug as string,
  path: partPath({ slug: r.slug as string, number: r.number as number }),
  title: r.title as string,
  category: { id: r.category_id as string, name: r.category_name as string },
  condition: r.condition as Condition,
  priceCents: r.price_cents === null ? null : Number(r.price_cents),
  city: r.city as string,
  uf: r.uf as string,
  status: r.status as PartStatus,
  fits: r.fits as PartFit[],
  cover: (r.cover as PartPhoto) ?? null,
  createdAt: r.created_at as Date,
  expiresAt: r.expires_at as Date,
});

export async function partCategories() {
  await connection();
  return asAnon(
    (tx) => tx<{ id: string; name: string }[]>`
    select id, name from mbs.part_categories order by sort_order`,
  );
}

export interface PartFilter {
  modelId?: string;
  categoryId?: string;
  uf?: string;
  condition?: Condition;
  /** cents */
  priceMin?: number;
  priceMax?: number;
  q?: string;
  sellerId?: string;
  excludeId?: string;
  page?: number;
  pageSize?: number;
}

export const PARTS_PAGE_SIZE = 20;

/** Ads that are up, newest first, with the filters of the search (plan 4.7). */
export async function listParts(filter: PartFilter = {}) {
  await connection();
  const pageSize = filter.pageSize ?? PARTS_PAGE_SIZE;
  const page = Math.max(1, filter.page ?? 1);
  const q = filter.q?.trim().slice(0, 120) ?? "";
  return asAnon(async (tx) => {
    const where = [tx`l.status = 'active'`];
    if (filter.modelId) {
      where.push(tx`exists (select 1 from mbs.part_listing_models f
                             where f.listing_id = l.id and f.model_id = ${filter.modelId})`);
    }
    if (filter.categoryId) where.push(tx`l.category_id = ${filter.categoryId}`);
    if (filter.uf) where.push(tx`l.uf = ${filter.uf}`);
    if (filter.condition) where.push(tx`l.condition = ${filter.condition}`);
    if (filter.priceMin !== undefined) where.push(tx`l.price_cents >= ${filter.priceMin}`);
    if (filter.priceMax !== undefined) where.push(tx`l.price_cents <= ${filter.priceMax}`);
    if (filter.sellerId) where.push(tx`l.seller_id = ${filter.sellerId}`);
    if (filter.excludeId) where.push(tx`l.id <> ${filter.excludeId}`);
    if (q) where.push(tx`l.search_vector @@ websearch_to_tsquery('mbs.pt_unaccent', ${q})`);
    const cond = where.reduce((acc, c) => tx`${acc} and ${c}`);
    const rows = await tx<Row[]>`
      select ${COLUMNS(tx)}, count(*) over () as total
      from mbs.part_listings l join mbs.part_categories c on c.id = l.category_id
      where ${cond}
      order by l.created_at desc
      limit ${pageSize} offset ${(page - 1) * pageSize}`;
    const total = Number(rows[0]?.total ?? 0);
    return {
      items: rows.map(toSummary),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / pageSize)),
    };
  });
}

/**
 * One ad. Visitors see active and sold ones; with a viewer, the seller (and the
 * team) also see their pending, expired and removed ads.
 */
export async function getPart(
  number: number,
  viewer?: { profileId: string; staff: boolean },
): Promise<PartDetail | null> {
  await connection();
  const run = viewer ? <T>(fn: (tx: Tx) => Promise<T>) => db().begin(fn) as Promise<T> : asAnon;
  const me = viewer?.profileId ?? "00000000-0000-0000-0000-000000000000";
  const staff = viewer?.staff ?? false;
  return run(async (tx) => {
    const [r] = await tx<Row[]>`
      select ${COLUMNS(tx)}, l.description, l.part_number, l.sold_at, l.views_count, l.seller_id,
        p.handle, p.display_name, p.created_at as since, p.reputation,
        (select row_to_json(ph) from (select id, variants, width, height, alt, vehicle_id as "vehicleId"
           from mbs.member_photos where id = p.avatar_photo_id) ph) as avatar,
        (select concat_ws(' ', m.name, g.version, g.year) from mbs.garage_vehicles g
           join mbs.vehicle_models m on m.id = g.model_id where g.profile_id = p.id and g.is_primary limit 1) as car
      from mbs.part_listings l
      join mbs.part_categories c on c.id = l.category_id
      join mbs.profiles p on p.id = l.seller_id
      where l.number = ${number}
        and (l.status in ('active', 'sold') or l.seller_id = ${me} or ${staff})`;
    if (!r) return null;
    const photos = await tx<PartPhoto[]>`
      select id, width, height, variants, alt from mbs.member_photos
      where part_listing_id = ${r.id as string} order by sort_order`;
    return {
      ...toSummary(r),
      description: r.description as string,
      partNumber: (r.part_number as string) ?? null,
      soldAt: (r.sold_at as Date) ?? null,
      viewsCount: r.views_count as number,
      photos,
      seller: {
        id: r.seller_id as string,
        handle: r.handle as string,
        name: r.display_name as string,
        avatar: (r.avatar as MemberPhoto) ?? null,
        car: (r.car as string) || null,
        since: r.since as Date,
        reputation: Number(r.reputation ?? 0),
        level: levelFor(Number(r.reputation ?? 0)).name,
      },
    };
  });
}

/** Every ad of a member, for "Meus anúncios" (all statuses). */
export async function myParts(profileId: string) {
  await connection();
  const rows = await db()<Row[]>`
    select ${COLUMNS(db() as unknown as Tx)}, l.views_count
    from mbs.part_listings l join mbs.part_categories c on c.id = l.category_id
    where l.seller_id = ${profileId}
    order by (l.status = 'active') desc, l.created_at desc`;
  return rows.map((r) => ({ ...toSummary(r), viewsCount: r.views_count as number }));
}
