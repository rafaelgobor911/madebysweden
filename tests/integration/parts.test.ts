import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  approveContent,
  hideContent,
  type Moderator,
  moderationQueue,
  reportContent,
  sanctionMember,
  setPartSettings,
} from "@/lib/forum/moderation";
import { listNotifications } from "@/lib/forum/notifications";
import type { ForumActor } from "@/lib/forum/rules";
import { type PartInput, partSchema } from "@/lib/parts/rules";
import {
  createListing,
  deleteListing,
  expireParts,
  listingContact,
  markSold,
  PartError,
  renewListing,
  sellerGate,
  updateListing,
} from "@/lib/parts/write";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("parts classifieds", () => {
  let sql: postgres.Sql;
  let mod: Moderator;
  const actors = new Map<string, ForumActor>();
  const actor = (h: string) => actors.get(h)!;
  const input = (over: Partial<Record<string, unknown>> = {}): PartInput =>
    partSchema.parse({
      title: "Retrovisor direito completo, XC60",
      categoryId: "carroceria",
      condition: "used",
      price: "1.250",
      negotiable: false,
      partNumber: "",
      city: "Curitiba",
      uf: "PR",
      whatsapp: "(41) 99999-0000",
      email: "",
      description: "Retrovisor completo, com pisca e aquecimento. Sem trincas.",
      fits: [{ modelId: "xc60", yearFrom: "2014", yearTo: "2017" }],
      ...over,
    });
  const asAnon = <T>(fn: (tx: postgres.TransactionSql) => Promise<T>) =>
    sql.begin(async (tx) => {
      await tx`set local role anon`;
      return fn(tx);
    }) as Promise<T>;

  async function newMember(handle: string, reputation = 0) {
    await sql`delete from mbs.profiles where handle = ${handle}`;
    const [row] = await sql<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, onboarded_at, email, reputation)
      values (${handle}, ${handle}, 'user', now(), ${`${handle}@example.com`}, ${reputation})
      returning id`;
    actors.set(handle, { profileId: row!.id, handle, role: "user" });
    return row!.id;
  }

  beforeAll(async () => {
    sql = postgres(url!, { max: 3, onnotice: () => {} });
    for (const p of await sql<{ id: string; handle: string; role: string }[]>`
      select id, handle, role from mbs.profiles where handle in ('tecnico.ricardo', 'joao_eletrico', 'rafa')`) {
      actors.set(p.handle, {
        profileId: p.id,
        handle: p.handle,
        role: p.role as ForumActor["role"],
      });
    }
    mod = { profileId: actor("rafa").profileId, actor: "staff:rafa@example.com" };
    await sql`insert into mbs.app_settings (key, value) values ('forum_review_first_posts', '1')
              on conflict (key) do update set value = '1'`;
    await sql`insert into mbs.app_settings (key, value) values ('forum_first_post_area', '"apresentacoes"')
              on conflict (key) do update set value = excluded.value`;
    await setPartSettings(sql, mod, { days: 60, minLevel: 0 });
  });

  afterAll(async () => {
    await setPartSettings(sql, mod, { days: 60, minLevel: 0 });
    await sql.end();
  });

  it("validates the form: price or 'a combinar', a contact, the years and the models", () => {
    expect(input().priceCents).toBe(125000);
    expect(input().whatsapp).toBe("+5541999990000");
    expect(input({ negotiable: true, price: "" }).priceCents).toBeNull();
    const fail = (over: Record<string, unknown>) => partSchema.safeParse({ ...input(), ...over });
    expect(partSchema.safeParse({ ...input(), price: "", negotiable: false }).success).toBe(false);
    expect(
      partSchema.safeParse({
        title: "Retrovisor direito completo, XC60",
        categoryId: "carroceria",
        condition: "used",
        price: "10",
        negotiable: false,
        city: "Curitiba",
        uf: "PR",
        whatsapp: "",
        email: "",
        description: "Retrovisor completo, sem trincas.",
        fits: [{ modelId: "xc60", yearFrom: "", yearTo: "" }],
      }).success,
    ).toBe(false);
    expect(fail({ fits: [] }).success).toBe(false);
  });

  it("a seller who is new, sanctioned or below the panel's level cannot post", async () => {
    const id = await newMember("pecas.novato");
    // not introduced yet (D-100)
    await expect(sellerGate(sql, actor("pecas.novato"))).rejects.toThrow(/apresente-se/);
    // introduced: one approved post
    await sql`
      insert into mbs.forum_topics (category_id, author_id, last_post_author_id, kind, title, slug, body, body_text, status)
      select id, ${id}, ${id}, 'discussion', 'Olá, sou o novato', 'ola-sou-o-novato', '{"type":"doc","content":[]}', 'Olá', 'open'
      from mbs.forum_categories where slug = 'apresentacoes'`;
    await expect(sellerGate(sql, actor("pecas.novato"))).resolves.toBeTruthy();

    await setPartSettings(sql, mod, { days: 60, minLevel: 2 });
    await expect(sellerGate(sql, actor("pecas.novato"))).rejects.toThrow(
      /a partir do nível Rodando \(15 pontos/,
    );
    // the team always can
    await expect(sellerGate(sql, actor("rafa"))).resolves.toBeTruthy();
    await setPartSettings(sql, mod, { days: 60, minLevel: 0 });

    await sanctionMember(sql, mod, id, {
      kind: "suspension",
      reason: "Teste",
      days: 3,
      hideAll: false,
    });
    await expect(createListing(sql, actor("pecas.novato"), input(), [])).rejects.toThrow(PartError);
  });

  it("creates, edits, sells, renews and deletes an ad; only members see the contact", async () => {
    const ricardo = actor("tecnico.ricardo");
    const ad = await createListing(sql, ricardo, input(), []);
    expect(ad.pending).toBe(false);
    expect(ad.path).toMatch(new RegExp(`^/pecas/retrovisor-direito-completo-xc60-${ad.number}$`));

    // anon reads the ad but not the contact columns (RLS + column grants)
    const [pub] = await asAnon(
      (tx) => tx`select title, status from mbs.part_listings where id = ${ad.id}`,
    );
    expect(pub).toMatchObject({ status: "active" });
    await expect(
      asAnon((tx) => tx`select contact_whatsapp from mbs.part_listings where id = ${ad.id}`),
    ).rejects.toThrow(/permission denied/);
    expect(await listingContact(sql, ad.id)).toEqual({ whatsapp: "+5541999990000", email: null });

    // somebody else cannot change it
    await expect(markSold(sql, actor("joao_eletrico"), ad.id)).rejects.toThrow(/Só quem anunciou/);

    await updateListing(
      sql,
      null,
      ricardo,
      ad.id,
      input({ price: "1.100", fits: [{ modelId: "xc60", yearFrom: "", yearTo: "" }] }),
      [],
    );
    const [edited] = await sql<{ price_cents: string; models: number }[]>`
      select price_cents, (select count(*)::int from mbs.part_listing_models where listing_id = l.id) as models
      from mbs.part_listings l where id = ${ad.id}`;
    expect(Number(edited!.price_cents)).toBe(110000);
    expect(edited!.models).toBe(1);

    await markSold(sql, ricardo, ad.id);
    expect(await listingContact(sql, ad.id)).toBeNull();
    await expect(renewListing(sql, ricardo, ad.id)).rejects.toThrow(PartError);

    // an expired ad comes back with a new period
    await sql`update mbs.part_listings set status = 'expired', expires_at = now() - interval '1 day' where id = ${ad.id}`;
    const renewed = await renewListing(sql, ricardo, ad.id);
    expect(renewed.expires.getTime()).toBeGreaterThan(Date.now() + 59 * 86_400_000);

    await deleteListing(sql, null, ricardo, ad.id);
    const [gone] = await sql`select 1 from mbs.part_listings where id = ${ad.id}`;
    expect(gone).toBeUndefined();
  });

  it("holds an ad with a term under review, and the team approves it", async () => {
    await sql`insert into mbs.blocked_terms (term, action) values ('renda extra', 'review') on conflict do nothing`;
    const ad = await createListing(
      sql,
      actor("joao_eletrico"),
      input({ description: "Peça boa. Também ofereço renda extra para revendedores." }),
      [],
    );
    expect(ad.pending).toBe(true);
    const [hidden] = await asAnon((tx) => tx`select 1 from mbs.part_listings where id = ${ad.id}`);
    expect(hidden).toBeUndefined();
    const queue = await moderationQueue(sql);
    expect(queue.some((q) => q.kind === "listing" && q.id === ad.id)).toBe(true);
    await approveContent(sql, mod, { kind: "listing", id: ad.id });
    const [row] = await sql<
      { status: string }[]
    >`select status from mbs.part_listings where id = ${ad.id}`;
    expect(row!.status).toBe("active");
    await deleteListing(sql, null, actor("joao_eletrico"), ad.id);
  });

  it("three reports take an ad down; removing it tells the seller", async () => {
    const seller = actor("joao_eletrico");
    const ad = await createListing(sql, seller, input({ title: "Cabo de recarga para teste" }), []);
    for (const h of ["rep.um", "rep.dois", "rep.tres"]) {
      await newMember(h);
      await reportContent(sql, actor(h), { kind: "listing", id: ad.id }, "spam", null);
    }
    const [held] = await sql<{ status: string; held_reason: string }[]>`
      select status, held_reason from mbs.part_listings where id = ${ad.id}`;
    expect(held).toMatchObject({ status: "pending", held_reason: "reports" });

    await hideContent(sql, mod, { kind: "listing", id: ad.id }, "Anúncio repetido");
    const [removed] = await sql<
      { status: string }[]
    >`select status from mbs.part_listings where id = ${ad.id}`;
    expect(removed!.status).toBe("removed");
    const notes = await listNotifications(sql, seller.profileId);
    expect(notes.some((n) => n.kind === "listing" || n.kind === "moderation")).toBe(true);
    // the seller can still delete their removed ad
    await deleteListing(sql, null, seller, ad.id);
  });

  it("the expiry job warns a week ahead, then expires, once each", async () => {
    const seller = actor("tecnico.ricardo");
    const soon = await createListing(sql, seller, input({ title: "Peça que expira logo" }), []);
    const late = await createListing(sql, seller, input({ title: "Peça já vencida" }), []);
    await sql`update mbs.part_listings set expires_at = now() + interval '3 days' where id = ${soon.id}`;
    await sql`update mbs.part_listings set expires_at = now() - interval '1 hour' where id = ${late.id}`;

    const first = await expireParts(sql);
    expect(first.status).toBe("ok");
    const again = await expireParts(sql);
    const statuses = await sql<{ id: string; status: string; expiry_warned_at: Date | null }[]>`
      select id, status, expiry_warned_at from mbs.part_listings where id in (${soon.id}, ${late.id})`;
    const byId = new Map(statuses.map((s) => [s.id, s]));
    expect(byId.get(soon.id)).toMatchObject({ status: "active" });
    expect(byId.get(soon.id)!.expiry_warned_at).not.toBeNull();
    expect(byId.get(late.id)).toMatchObject({ status: "expired" });
    expect(again.stats).toMatchObject({ warned: 0, expired: 0 });

    const notes = await listNotifications(sql, seller.profileId);
    expect(notes.filter((n) => n.excerpt.includes("Peça que expira logo"))).toHaveLength(1);
    expect(notes.filter((n) => n.excerpt.includes("Peça já vencida"))).toHaveLength(1);
    for (const ad of [soon, late]) await deleteListing(sql, null, seller, ad.id);
  });
});
