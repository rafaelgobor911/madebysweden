import "server-only";

/**
 * Writing parts ads (plan 4.7). Selling needs an account in good standing:
 * no sanction, the introduction approved (D-100) and the minimum level (panel
 * setting, D-104). The text goes through the same anti-spam lists as the forum.
 */
import type postgres from "postgres";

import { b, slugify } from "@/lib/content/body";
import { formatDate } from "@/lib/content/format";
import { LEVELS } from "@/lib/forum/levels";
import type { ForumActor } from "@/lib/forum/rules";
import { isForumStaff } from "@/lib/forum/rules";
import { judgeContent, spamLists } from "@/lib/forum/spam";
import { introMessage, memberGate } from "@/lib/forum/standing";
import { notify } from "@/lib/forum/write";
import { runJob } from "@/lib/jobs/runner";
import type { MediaStorage } from "@/lib/media/storage";

import { EXPIRY_WARNING_DAYS, PART_LIMITS, type PartInput, partPath } from "./rules";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

export class PartError extends Error {}

export async function partSettings(sql: Sql | Tx) {
  const rows = await sql<{ key: string; value: unknown }[]>`
    select key, value from mbs.app_settings where key in ('parts_days', 'parts_min_level')`;
  const get = (key: string, fallback: number) => {
    const n = Number(rows.find((r) => r.key === key)?.value ?? fallback);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    days: Math.max(7, Math.min(180, get("parts_days", 60))),
    minLevel: Math.max(0, Math.min(LEVELS.length - 1, get("parts_min_level", 0))),
  };
}

/** Who may sell, or the reason they can't yet (shown on the form). */
export async function sellerGate(sql: Sql | Tx, actor: ForumActor) {
  const gate = await memberGate(sql, actor, PartError);
  if (gate.introArea) throw new PartError(introMessage(gate.introArea));
  const { minLevel, days } = await partSettings(sql);
  if (!gate.staff && gate.level.level < minLevel) {
    const level = LEVELS[minLevel]!;
    throw new PartError(
      `Anunciar peças é liberado a partir do nível ${level.name} (${level.min} pontos na comunidade). Você ganha pontos quando marcam as suas respostas como úteis ou como solução.`,
    );
  }
  return { gate, days };
}

function siteHosts(): string[] {
  try {
    return process.env.NEXT_PUBLIC_SITE_URL
      ? [new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname]
      : [];
  } catch {
    return [];
  }
}

/** Refuses (throws) or holds the ad: blocked terms and domains, as in the forum. */
async function screen(tx: Tx, staff: boolean, input: PartInput, photos: number) {
  if (staff) return null;
  const doc = b.doc(...input.description.split(/\n+/).map((line) => b.p(line)));
  const verdict = judgeContent(
    { text: input.description, title: input.title, doc, images: 0 },
    await spamLists(tx),
    { links: true, maxImages: PART_LIMITS.photos, sellParts: true },
    siteHosts(),
  );
  if (verdict.refuse) throw new PartError(verdict.refuse);
  if (photos > PART_LIMITS.photos)
    throw new PartError(`Use no máximo ${PART_LIMITS.photos} fotos.`);
  return verdict.review ? ("term" as const) : null;
}

async function saveFits(tx: Tx, listingId: string, fits: PartInput["fits"]) {
  const known = new Set(
    (
      await tx<
        { id: string }[]
      >`select id from mbs.vehicle_models where id in ${tx(fits.map((f) => f.modelId))}`
    ).map((r) => r.id),
  );
  const rows = fits
    .filter((f) => known.has(f.modelId))
    .map((f) => ({
      listing_id: listingId,
      model_id: f.modelId,
      year_from: f.yearFrom,
      year_to: f.yearTo,
    }));
  if (!rows.length) throw new PartError("Escolha pelo menos um modelo da lista.");
  await tx`delete from mbs.part_listing_models where listing_id = ${listingId}`;
  await tx`insert into mbs.part_listing_models ${tx(rows, "listing_id", "model_id", "year_from", "year_to")}`;
}

/**
 * Attaches the seller's uploaded photos to the ad, in order, and returns the
 * files of photos taken out (to remove from storage after the transaction).
 */
async function attachPhotos(
  tx: Tx,
  sellerId: string,
  listingId: string,
  photoIds: string[],
  title: string,
) {
  const ids = [...new Set(photoIds.filter((id) => /^[0-9a-f-]{36}$/.test(id)))].slice(
    0,
    PART_LIMITS.photos,
  );
  const owned = ids.length
    ? await tx<{ id: string }[]>`
        select id from mbs.member_photos
        where id in ${tx(ids)} and kind = 'part' and profile_id = ${sellerId}
          and (part_listing_id is null or part_listing_id = ${listingId})`
    : [];
  const ok = ids.filter((id) => owned.some((o) => o.id === id));
  for (const [i, id] of ok.entries()) {
    // The ad's title is the description of its photos (text alternative, WCAG 1.1.1).
    const alt = i === 0 ? title : `${title}, foto ${i + 1}`;
    await tx`update mbs.member_photos set part_listing_id = ${listingId}, sort_order = ${i}, alt = ${alt}
             where id = ${id}`;
  }
  const gone = await tx<{ variants: { path: string }[] }[]>`
    delete from mbs.member_photos
    where part_listing_id = ${listingId} and not (id = any(${ok}::uuid[]))
    returning variants`;
  return gone.flatMap((g) => g.variants.map((v) => v.path));
}

async function audit(tx: Tx | Sql, actor: ForumActor, action: string, id: string) {
  await tx`insert into mbs.audit_log (actor, action, entity, entity_id)
           values (${`member:${actor.profileId}`}, ${action}, 'part_listing', ${id})`;
}

export async function createListing(
  sql: Sql,
  actor: ForumActor,
  input: PartInput,
  photoIds: string[],
): Promise<{ id: string; number: number; path: string; pending: boolean }> {
  return sql.begin(async (tx) => {
    const { gate, days } = await sellerGate(tx, actor);
    const held = await screen(tx, gate.staff, input, photoIds.length);
    const [category] = await tx`select 1 from mbs.part_categories where id = ${input.categoryId}`;
    if (!category) throw new PartError("Escolha a categoria.");
    const [row] = await tx<{ id: string; number: number; slug: string }[]>`
      insert into mbs.part_listings ${tx({
        seller_id: actor.profileId,
        category_id: input.categoryId,
        title: input.title,
        slug: slugify(input.title),
        description: input.description,
        condition: input.condition,
        price_cents: input.priceCents,
        part_number: input.partNumber,
        city: input.city,
        uf: input.uf,
        contact_whatsapp: input.whatsapp,
        contact_email: input.email,
        status: held ? "pending" : "active",
        held_reason: held,
        expires_at: new Date(Date.now() + days * 86_400_000),
      })}
      returning id, number, slug`;
    await saveFits(tx, row!.id, input.fits);
    await attachPhotos(tx, actor.profileId, row!.id, photoIds, input.title);
    return { id: row!.id, number: row!.number, path: partPath(row!), pending: Boolean(held) };
  });
}

interface ListingRow {
  id: string;
  number: number;
  slug: string;
  seller_id: string;
  status: string;
  title: string;
  expires_at: Date;
}

/** The ad, for its seller or the team. A removed ad can only be deleted (it is the seller's data). */
async function loadOwn(
  tx: Tx,
  actor: ForumActor,
  id: string,
  allowRemoved = false,
): Promise<ListingRow> {
  const [row] = await tx<ListingRow[]>`
    select id, number, slug, seller_id, status, title, expires_at from mbs.part_listings
    where id = ${id} for update`;
  if (!row || (row.status === "removed" && !allowRemoved)) {
    throw new PartError("Anúncio não encontrado.");
  }
  if (row.seller_id !== actor.profileId && !isForumStaff(actor.role)) {
    throw new PartError("Só quem anunciou pode mudar este anúncio.");
  }
  return row;
}

export async function updateListing(
  sql: Sql,
  storage: MediaStorage | null,
  actor: ForumActor,
  id: string,
  input: PartInput,
  photoIds: string[],
): Promise<{ path: string; pending: boolean }> {
  const result = await sql.begin(async (tx) => {
    const row = await loadOwn(tx, actor, id);
    const gate = await memberGate(tx, actor, PartError);
    const held = await screen(tx, gate.staff, input, photoIds.length);
    const status = held && row.status === "active" ? "pending" : row.status;
    const [updated] = await tx<{ slug: string; number: number }[]>`
      update mbs.part_listings set ${tx({
        category_id: input.categoryId,
        title: input.title,
        slug: slugify(input.title),
        description: input.description,
        condition: input.condition,
        price_cents: input.priceCents,
        part_number: input.partNumber,
        city: input.city,
        uf: input.uf,
        contact_whatsapp: input.whatsapp,
        contact_email: input.email,
        status,
        ...(status === "pending" && row.status !== "pending" ? { held_reason: "term" } : {}),
      })}
      where id = ${id} returning slug, number`;
    await saveFits(tx, id, input.fits);
    const gone = await attachPhotos(tx, row.seller_id, id, photoIds, input.title);
    if (row.seller_id !== actor.profileId) await audit(tx, actor, "parts.edit", id);
    return { path: partPath(updated!), pending: status === "pending", gone };
  });
  if (result.gone.length) await storage?.remove?.(result.gone).catch(() => {});
  return { path: result.path, pending: result.pending };
}

export async function markSold(sql: Sql, actor: ForumActor, id: string) {
  return sql.begin(async (tx) => {
    const row = await loadOwn(tx, actor, id);
    if (row.status !== "active" && row.status !== "expired") {
      throw new PartError("Só anúncios no ar ou expirados podem ser marcados como vendidos.");
    }
    await tx`update mbs.part_listings set status = 'sold', sold_at = now() where id = ${id}`;
    return { path: partPath(row) };
  });
}

/** Another period online (an active ad or an expired one). */
export async function renewListing(sql: Sql, actor: ForumActor, id: string) {
  return sql.begin(async (tx) => {
    const row = await loadOwn(tx, actor, id);
    if (row.status !== "active" && row.status !== "expired") {
      throw new PartError("Este anúncio não pode ser renovado.");
    }
    const { days } = await partSettings(tx);
    await memberGate(tx, actor, PartError);
    const expires = new Date(Date.now() + days * 86_400_000);
    await tx`
      update mbs.part_listings set status = 'active', expires_at = ${expires}, renewed_at = now(),
        expiry_warned_at = null
      where id = ${id}`;
    return { path: partPath(row), expires };
  });
}

/** The seller takes the ad down for good: the ad, its contact and its photos go. */
export async function deleteListing(
  sql: Sql,
  storage: MediaStorage | null,
  actor: ForumActor,
  id: string,
) {
  const files = await sql.begin(async (tx) => {
    const row = await loadOwn(tx, actor, id, true);
    const photos = await tx<{ variants: { path: string }[] }[]>`
      select variants from mbs.member_photos where part_listing_id = ${id}`;
    await tx`delete from mbs.part_listings where id = ${row.id}`;
    if (row.seller_id !== actor.profileId) await audit(tx, actor, "parts.delete", id);
    return photos.flatMap((p) => p.variants.map((v) => v.path));
  });
  if (files.length) await storage?.remove?.(files).catch(() => {});
}

/** Contact of an ad that is up, for a signed-in member. */
export async function listingContact(sql: Sql, id: string) {
  const [row] = await sql<{ whatsapp: string | null; email: string | null }[]>`
    select contact_whatsapp as whatsapp, contact_email as email from mbs.part_listings
    where id = ${id} and status = 'active'`;
  return row ?? null;
}

export async function countPartView(sql: Sql, id: string) {
  await sql`update mbs.part_listings set views_count = views_count + 1 where id = ${id}`;
}

// --- Expiry (job "expire-parts") --------------------------------------------------------------

/**
 * Warns sellers a week before their ad expires and expires the ads whose time
 * is up, with a notice (site and e-mail) to renew in "Meus anúncios".
 */
export function expireParts(sql: Sql, options: { dryRun?: boolean; now?: Date } = {}) {
  return runJob(sql, "expire-parts", options, async ({ write }) => {
    const now = options.now ?? new Date();
    return write(async (tx) => {
      const warn = await tx<{ id: string; seller_id: string; title: string; expires_at: Date }[]>`
        update mbs.part_listings set expiry_warned_at = ${now}
        where status = 'active' and expiry_warned_at is null
          and expires_at > ${now} and expires_at <= ${now}::timestamptz + make_interval(days => ${EXPIRY_WARNING_DAYS})
        returning id, seller_id, title, expires_at`;
      for (const l of warn) {
        await notify(tx, null, [
          {
            profileId: l.seller_id,
            kind: "listing",
            topicId: null,
            message: `Seu anúncio "${l.title}" expira em ${formatDate(l.expires_at)}. Renove em Meus anúncios para continuar no ar.`,
          },
        ]);
      }
      const expired = await tx<{ id: string; seller_id: string; title: string }[]>`
        update mbs.part_listings set status = 'expired'
        where status = 'active' and expires_at <= ${now}
        returning id, seller_id, title`;
      for (const l of expired) {
        await notify(tx, null, [
          {
            profileId: l.seller_id,
            kind: "listing",
            topicId: null,
            message: `Seu anúncio "${l.title}" expirou e saiu do ar. Renove em Meus anúncios, se a peça ainda estiver à venda.`,
          },
        ]);
      }
      return { warned: warn.length, expired: expired.length };
    });
  });
}
