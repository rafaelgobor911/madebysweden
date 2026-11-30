/**
 * Phase 6 seed: a moderation scenario for Rafa to handle in the panel (the
 * phase's delivery: "uma simulação de spam e denúncias tratada pelo painel"),
 * the starting blocked lists, and the reputation of the sample members,
 * computed from the "útil" reactions and solutions already in the forum.
 * Everything here is fictitious; spam texts carry no real contacts or sites.
 */
import { b, bodyToText, type BodyDoc } from "../../src/lib/content/body";

import type postgres from "postgres";

type Tx = postgres.TransactionSql;

const TERMS: [string, "review" | "block"][] = [
  ["renda extra", "review"],
  ["trabalhe em casa", "review"],
  ["ganhe dinheiro", "block"],
  ["cassino online", "block"],
];

const DOMAINS: [string, string][] = [
  ["bit.ly", "Encurtador: esconde o destino do link"],
  ["tinyurl.com", "Encurtador: esconde o destino do link"],
  ["ofertas-relampago.example", "Site de spam (fictício, da simulação)"],
];

const json = (tx: Tx, doc: BodyDoc) => tx.json(doc as unknown as postgres.JSONValue);

export async function seedModeration(tx: Tx) {
  for (const [term, action] of TERMS) {
    await tx`insert into mbs.blocked_terms (term, action) values (${term}, ${action}) on conflict do nothing`;
  }
  for (const [domain, note] of DOMAINS) {
    await tx`insert into mbs.blocked_domains (domain, note) values (${domain}, ${note}) on conflict do nothing`;
  }

  const id = async (handle: string) =>
    (await tx<{ id: string }[]>`select id from mbs.profiles where handle = ${handle}`)[0]?.id ??
    null;
  const topicId = async (number: number) =>
    (await tx<{ id: string }[]>`select id from mbs.forum_topics where number = ${number}`)[0]?.id ??
    null;
  const category = async (slug: string) =>
    (await tx<{ id: string }[]>`select id from mbs.forum_categories where slug = ${slug}`)[0]!.id;

  const member = async (handle: string, name: string, daysAgo: number) => {
    const existing = await id(handle);
    if (existing) return existing;
    const since = new Date(Date.now() - daysAgo * 86_400_000);
    const [row] = await tx<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, onboarded_at, created_at)
      values (${handle}, ${name}, 'user', ${since}, ${since}) returning id`;
    await tx`insert into mbs.email_preferences (profile_id) values (${row!.id})`;
    return row!.id;
  };
  const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

  // 1. A spam account, created today: its "introduction" is spam, held as a first post.
  const spammer = await member("oportunidade.ja", "Oportunidade Já", 0);
  const spamBody = b.doc(
    b.p("Renda extra garantida trabalhando em casa, sem experiência. Vagas limitadas!"),
    b.p("Chame no privado que eu passo os detalhes."),
  );
  await tx`
    insert into mbs.forum_topics (category_id, author_id, last_post_author_id, kind, title, slug, body, body_text,
      status, held_reason, created_at, last_post_at)
    values (${await category("apresentacoes")}, ${spammer}, ${spammer}, 'discussion',
      'Renda extra para donos de Volvo', 'renda-extra-para-donos-de-volvo', ${json(tx, spamBody)},
      ${bodyToText(spamBody)}, 'pending', 'first_post', ${minutesAgo(40)}, ${minutesAgo(40)})`;

  // 2. A real newcomer whose introduction waits for approval (D-100).
  const newcomer = await member("carla.v40", "Carla", 1);
  const intro = b.doc(
    b.p(
      "Oi, pessoal! Sou a Carla, de Joinville. Tenho um V40 T4 2016 e estou pensando em trocar por um EX30 no ano que vem.",
    ),
    b.p("Entrei para aprender com quem já tem elétrico. Obrigada pela acolhida!"),
  );
  await tx`
    insert into mbs.forum_topics (category_id, author_id, last_post_author_id, kind, title, slug, body, body_text,
      status, held_reason, model_id, created_at, last_post_at)
    values (${await category("apresentacoes")}, ${newcomer}, ${newcomer}, 'discussion',
      'Oi! Sou a Carla, do V40 T4', 'oi-sou-a-carla-do-v40-t4', ${json(tx, intro)}, ${bodyToText(intro)},
      'pending', 'first_post', 'v40', ${minutesAgo(90)}, ${minutesAgo(90)})`;

  // 3. A rude reply, reported by two members (still public: below the automatic hold).
  const rude = await member("apressado.t5", "Apressado", 120);
  const gearbox = await topicId(1031);
  const reporters = [await id("marina.c"), await id("tecnico.ricardo"), await id("joao_eletrico")];
  if (gearbox) {
    const body = b.doc(
      b.p("Pergunta boba. Qualquer um sabe que é o câmbio. Vai ler o manual antes de perguntar."),
    );
    const [post] = await tx<{ id: string }[]>`
      insert into mbs.forum_posts (topic_id, author_id, body, body_text, created_at)
      values (${gearbox}, ${rude}, ${json(tx, body)}, ${bodyToText(body)}, ${minutesAgo(300)})
      returning id`;
    for (const [i, reporter] of reporters.slice(0, 2).entries()) {
      if (!reporter) continue;
      await tx`
        insert into mbs.reports (target_kind, target_id, reporter_id, reason, details, created_at)
        values ('post', ${post!.id}, ${reporter}, 'offensive',
          ${i === 0 ? "Grosseria com quem está começando." : null}, ${minutesAgo(200 - i * 30)})`;
    }
  }

  // 4. A selling-in-the-thread reply reported by three members: held automatically.
  const seller = await member("pecas.baratas", "Peças Baratas", 60);
  const erad = await topicId(1042);
  if (erad) {
    const body = b.doc(
      b.p(
        "Tenho fluido e peças de ERAD com preço imbatível, chama no privado que eu faço desconto.",
      ),
    );
    const [post] = await tx<{ id: string }[]>`
      insert into mbs.forum_posts (topic_id, author_id, body, body_text, status, held_reason, created_at)
      values (${erad}, ${seller}, ${json(tx, body)}, ${bodyToText(body)}, 'pending', 'reports', ${minutesAgo(600)})
      returning id`;
    for (const [i, reporter] of reporters.entries()) {
      if (!reporter) continue;
      await tx`
        insert into mbs.reports (target_kind, target_id, reporter_id, reason, details, created_at)
        values ('post', ${post!.id}, ${reporter}, 'spam',
          ${i === 1 ? "Anúncio no meio do tópico técnico; peças vão nos classificados." : null},
          ${minutesAgo(500 - i * 20)})`;
    }
  }

  // Reputation of the sample members, from the reactions and solutions already there.
  await tx`
    insert into mbs.reputation_events (profile_id, kind, points, target_kind, target_id, actor_id, created_at)
    select coalesce(t.author_id, p.author_id), 'useful', 1, r.target_kind, r.target_id, r.profile_id, r.created_at
    from mbs.forum_reactions r
    left join mbs.forum_topics t on r.target_kind = 'topic' and t.id = r.target_id
    left join mbs.forum_posts p on r.target_kind = 'post' and p.id = r.target_id
    where r.kind = 'useful' and coalesce(t.author_id, p.author_id) is not null
      and coalesce(t.author_id, p.author_id) <> r.profile_id
    on conflict do nothing`;
  await tx`
    insert into mbs.reputation_events (profile_id, kind, points, target_kind, target_id, actor_id)
    select p.author_id, 'solution', 5, 'post', p.id, t.author_id
    from mbs.forum_topics t join mbs.forum_posts p on p.id = t.solution_post_id
    where p.author_id is not null and p.author_id <> t.author_id
    on conflict do nothing`;
  await tx`
    update mbs.profiles pr set reputation = coalesce(
      (select sum(points) from mbs.reputation_events e where e.profile_id = pr.id), 0)`;
}
