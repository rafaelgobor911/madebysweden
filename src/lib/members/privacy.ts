/**
 * LGPD tools (rule 6): e-mail preferences, accepting new versions of the legal
 * texts, exporting a member's data and deleting the account. Deleting removes
 * everything the MBS keeps about the person; the login itself is shared with
 * Buy My Volvo and stays (D-75).
 */
import type postgres from "postgres";

import type { MediaStorage } from "@/lib/media/storage";
import { topicPath } from "@/lib/forum/paths";
import { mediaUrl } from "@/lib/media/url";
import { formatPrice, type PartStatus, partPath, STATUS_LABEL } from "@/lib/parts/rules";
import { absoluteUrl } from "@/lib/site";

import { LEGAL_VERSIONS } from "./rules";

type Sql = postgres.Sql;

export interface EmailPreferences {
  replies: boolean;
  dailyDigest: boolean;
  newsletter: boolean;
}

export async function getPreferences(sql: Sql, profileId: string): Promise<EmailPreferences> {
  const [row] = await sql<EmailPreferences[]>`
    select replies, daily_digest as "dailyDigest", newsletter from mbs.email_preferences where profile_id = ${profileId}`;
  return row ?? { replies: true, dailyDigest: false, newsletter: false };
}

export async function savePreferences(sql: Sql, profileId: string, prefs: EmailPreferences) {
  await sql`
    insert into mbs.email_preferences (profile_id, replies, daily_digest, newsletter, updated_at)
    values (${profileId}, ${prefs.replies}, ${prefs.dailyDigest}, ${prefs.newsletter}, now())
    on conflict (profile_id) do update set replies = excluded.replies, daily_digest = excluded.daily_digest,
      newsletter = excluded.newsletter, updated_at = now()`;
  await sql`insert into mbs.audit_log (actor, action, entity, entity_id, after)
            values (${`member:${profileId}`}, 'preferences.update', 'member', ${profileId}, ${sql.json(prefs as never)})`;
}

/** Legal texts whose current version the member has not accepted yet. */
export async function pendingLegal(sql: Sql, profileId: string): Promise<string[]> {
  const rows = await sql<{ document: string; version: string }[]>`
    select distinct on (document) document, version from mbs.terms_acceptances
    where profile_id = ${profileId} order by document, accepted_at desc`;
  return Object.entries(LEGAL_VERSIONS)
    .filter(([doc, version]) => rows.find((r) => r.document === doc)?.version !== version)
    .map(([doc]) => doc);
}

export async function acceptCurrentLegal(sql: Sql, profileId: string) {
  for (const document of await pendingLegal(sql, profileId)) {
    await sql`insert into mbs.terms_acceptances (profile_id, document, version)
              values (${profileId}, ${document}, ${LEGAL_VERSIONS[document as keyof typeof LEGAL_VERSIONS]})`;
  }
}

/** Everything the MBS keeps about the member, in plain Portuguese keys (portability). */
export async function exportMemberData(sql: Sql, profileId: string, loginEmail: string) {
  const [profile] = await sql`
    select handle, display_name, email, city, uf, bio, role, created_at, onboarded_at
    from mbs.profiles where id = ${profileId}`;
  const garage = await sql`
    select g.id, m.name as modelo, g.year as ano, g.version as versao, g.color as cor, g.km,
      g.ownership, g.is_primary, g.created_at
    from mbs.garage_vehicles g join mbs.vehicle_models m on m.id = g.model_id
    where g.profile_id = ${profileId} order by g.sort_order`;
  const photos = await sql<
    {
      kind: string;
      vehicle_id: string | null;
      variants: { path: string; w: number; format: string }[];
      created_at: Date;
    }[]
  >`
    select kind, vehicle_id, variants, created_at from mbs.member_photos where profile_id = ${profileId}`;
  const acceptances = await sql`
    select document, version, accepted_at from mbs.terms_acceptances where profile_id = ${profileId} order by accepted_at`;
  const prefs = await getPreferences(sql, profileId);
  const topics = await sql<
    { title: string; slug: string; number: number; body_text: string; created_at: Date }[]
  >`
    select title, slug, number, body_text, created_at from mbs.forum_topics
    where author_id = ${profileId} order by created_at`;
  const replies = await sql<
    {
      title: string;
      slug: string;
      number: number;
      body_text: string;
      status: string;
      created_at: Date;
    }[]
  >`
    select t.title, t.slug, t.number, p.body_text, p.status, p.created_at
    from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
    where p.author_id = ${profileId} order by p.created_at`;
  const parts = await sql<
    {
      title: string;
      slug: string;
      number: number;
      description: string;
      price_cents: number | null;
      city: string;
      uf: string;
      contact_whatsapp: string | null;
      contact_email: string | null;
      status: string;
      created_at: Date;
      expires_at: Date;
      photos: { path: string; w: number; format: string }[][];
    }[]
  >`
    select l.title, l.slug, l.number, l.description, l.price_cents, l.city, l.uf,
      l.contact_whatsapp, l.contact_email, l.status, l.created_at, l.expires_at,
      coalesce((select json_agg(ph.variants order by ph.sort_order) from mbs.member_photos ph
        where ph.part_listing_id = l.id), '[]') as photos
    from mbs.part_listings l where l.seller_id = ${profileId} order by l.created_at`;
  const [counts] = await sql<{ reactions: number; following: number; notifications: number }[]>`
    select (select count(*)::int from mbs.forum_reactions where profile_id = ${profileId}) as reactions,
      (select count(*)::int from mbs.forum_subscriptions where profile_id = ${profileId}) as following,
      (select count(*)::int from mbs.notifications where profile_id = ${profileId}) as notifications`;
  const emails = await sql`
    select kind, subject, status, created_at from mbs.email_outbox
    where lower(to_address) = ${loginEmail.toLowerCase()} order by created_at desc limit 500`;
  return {
    exportado_em: new Date().toISOString(),
    site: "Made by Sweden (madebysweden.com.br)",
    conta: profile
      ? {
          email_de_login: loginEmail,
          apelido: profile.handle,
          nome: profile.display_name,
          cidade: profile.city,
          uf: profile.uf,
          sobre: profile.bio,
          papel: profile.role,
          membro_desde: profile.created_at,
          perfil_completo_em: profile.onboarded_at,
        }
      : null,
    garagem: garage.map((g) => ({
      modelo: g.modelo,
      ano: g.ano,
      versao: g.versao,
      cor: g.cor,
      km: g.km,
      situacao: g.ownership === "own" ? "tenho" : "já tive",
      principal: g.is_primary,
      cadastrado_em: g.created_at,
      fotos: photos
        .filter((p) => p.vehicle_id === g.id)
        .map((p) =>
          mediaUrl(p.variants.reduce((a, b) => (b.w > a.w && b.format === "webp" ? b : a)).path),
        ),
    })),
    foto_do_perfil: photos
      .filter((p) => p.kind === "avatar")
      .map((p) =>
        mediaUrl(p.variants.reduce((a, b) => (b.w > a.w && b.format === "webp" ? b : a)).path),
      ),
    forum: {
      topicos: topics.map((t) => ({
        titulo: t.title,
        endereco: absoluteUrl(topicPath(t)),
        texto: t.body_text,
        criado_em: t.created_at,
      })),
      respostas: replies.map((r) => ({
        topico: r.title,
        endereco: absoluteUrl(topicPath(r)),
        texto: r.body_text,
        situacao: r.status === "visible" ? "publicada" : "removida",
        criada_em: r.created_at,
      })),
      imagens: photos
        .filter((p) => p.kind === "forum" && p.variants.length)
        .map((p) =>
          mediaUrl(p.variants.reduce((a, b) => (b.w > a.w && b.format === "webp" ? b : a)).path),
        ),
      reacoes_feitas: counts?.reactions ?? 0,
      topicos_e_areas_seguidos: counts?.following ?? 0,
      notificacoes: counts?.notifications ?? 0,
    },
    anuncios_de_pecas: parts.map((l) => ({
      titulo: l.title,
      endereco: absoluteUrl(partPath(l)),
      descricao: l.description,
      preco: formatPrice(l.price_cents === null ? null : Number(l.price_cents)),
      cidade: l.city,
      uf: l.uf,
      whatsapp: l.contact_whatsapp,
      email: l.contact_email,
      situacao: STATUS_LABEL[l.status as PartStatus] ?? l.status,
      criado_em: l.created_at,
      expira_em: l.expires_at,
      fotos: l.photos
        .filter((v) => v.length)
        .map((v) => mediaUrl(v.reduce((a, b) => (b.w > a.w && b.format === "webp" ? b : a)).path)),
    })),
    aceites: acceptances.map((a) => ({
      documento: a.document,
      versao: a.version,
      aceito_em: a.accepted_at,
    })),
    preferencias_de_email: {
      respostas_e_mencoes: prefs.replies,
      resumo_diario: prefs.dailyDigest,
      novidades: prefs.newsletter,
    },
    emails_enviados: emails.map((e) => ({
      tipo: e.kind,
      assunto: e.subject,
      situacao: e.status,
      data: e.created_at,
    })),
  };
}

export class StaffAccountError extends Error {}

/**
 * Deletes the member's data in the MBS: profile, garage, photos (files too),
 * acceptances and preferences. Staff accounts are refused (an admin removes
 * the role first). The audit log keeps only that an account was deleted.
 */
export async function deleteMemberData(
  sql: Sql,
  storage: MediaStorage | null,
  profileId: string,
  loginEmail: string,
) {
  const [profile] = await sql<
    { role: string }[]
  >`select role from mbs.profiles where id = ${profileId}`;
  if (!profile) return;
  if (profile.role !== "user") throw new StaffAccountError();
  const photos = await sql<{ variants: { path: string }[] }[]>`
    select variants from mbs.member_photos where profile_id = ${profileId}`;
  await sql.begin(async (tx) => {
    await tx`update mbs.profiles set avatar_photo_id = null where id = ${profileId}`;
    await tx`delete from mbs.profiles where id = ${profileId}`;
    await tx`delete from mbs.email_outbox where lower(to_address) = ${loginEmail.toLowerCase()}`;
    await tx`insert into mbs.audit_log (actor, action, entity, entity_id)
             values ('member:removed', 'account.delete', 'member', ${profileId})`;
  });
  await storage?.remove?.(photos.flatMap((p) => p.variants.map((v) => v.path))).catch(() => {});
}
