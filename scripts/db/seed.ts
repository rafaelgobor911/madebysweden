/**
 * Fictitious seed for local development, tests and staging (never the shared
 * production project: `isSharedProduction` refuses it). Content comes from the
 * Phase 1 samples; the taxonomy from the BMV copy plus MBS extras.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import { b, bodyToText, type BodyDoc } from "../../src/lib/content/body";
import { extractRelease, readEmail } from "../../src/lib/releases/parse";
import { models as sampleModels } from "../../src/lib/sample/community";
import { CATEGORIES, getArticle, stories, type Story } from "../../src/lib/sample/content";
import { MODELS } from "../../src/lib/taxonomy/bmv-data";
import { EXTRA_MODELS, familyOf } from "../../src/lib/taxonomy/extra";

import type { Sql } from "./lib";
import { seedForum } from "./seed-forum";

const TYPE: Record<Story["type"], "news" | "feature" | "guide"> = {
  noticia: "news",
  materia: "feature",
  guia: "guide",
};

/** dd/mm/aaaa at 09:00 in São Paulo (UTC−3). */
const brDate = (d: string, hour = 9) => {
  const [day, month, year] = d.split("/");
  return new Date(`${year}-${month}-${day}T${String(hour).padStart(2, "0")}:00:00-03:00`);
};

function storyBody(story: Story): BodyDoc {
  const article = getArticle(story.type, story.slug);
  if (!article) {
    return b.doc(
      b.p(story.dek ?? story.title),
      b.p("Texto de exemplo. O conteúdo de verdade é escrito no painel do Made by Sweden."),
    );
  }
  return b.doc(
    ...article.body.map((block) => {
      switch (block.kind) {
        case "p":
          return b.p(block.text);
        case "h2":
          return b.h2(block.text);
        case "ul":
          return b.ul(block.items);
        case "quote":
          return b.quote(block.text, block.cite);
      }
    }),
  );
}

const PAGES: { slug: string; title: string; body: BodyDoc }[] = [
  {
    slug: "sobre",
    title: "Sobre o Made by Sweden",
    body: b.doc(
      b.p(
        "O Made by Sweden é um portal independente de entusiastas Volvo no Brasil, com notícias, matérias, guias técnicos e o fórum da comunidade.",
      ),
      b.p(
        "Faz parte do mesmo ecossistema do Buy My Volvo, onde ficam os carros à venda. A comunidade também está no Instagram, em @madebysweden.br.",
      ),
    ),
  },
  {
    slug: "contato",
    title: "Contato",
    body: b.doc(
      b.p(
        "Fale com a equipe pelo Instagram @madebysweden.br. O e-mail de contato entra antes do lançamento.",
      ),
    ),
  },
  {
    slug: "regras-do-forum",
    title: "Regras do fórum",
    body: b.doc(
      b.p("Rascunho para revisão. A versão definitiva é publicada antes de o fórum abrir."),
      b.ul([
        "Respeito acima de tudo: sem ataques pessoais, preconceito ou assédio.",
        "Dúvidas técnicas com modelo, ano, motor e km ajudam todo mundo a responder.",
        "Carros à venda ficam no Buy My Volvo; aqui, só peças e acessórios.",
        "Sem spam, golpes ou links que não acrescentam à conversa.",
      ]),
    ),
  },
  {
    slug: "privacidade",
    title: "Política de Privacidade",
    body: b.doc(
      b.p("Rascunho para revisão de advogado. O texto definitivo é publicado antes do lançamento."),
    ),
  },
  {
    slug: "termos",
    title: "Termos de Uso",
    body: b.doc(
      b.p("Rascunho para revisão de advogado. O texto definitivo é publicado antes do lançamento."),
    ),
  },
  {
    slug: "cookies",
    title: "Política de Cookies",
    body: b.doc(
      b.p("Rascunho para revisão de advogado. O texto definitivo é publicado antes do lançamento."),
    ),
  },
];

const TAGS = [
  ["erad", "ERAD"],
  ["t8", "T8"],
  ["recall", "Recall"],
  ["pilot-assist", "Pilot Assist"],
  ["encontros", "Encontros"],
  ["robotica", "Robótica"],
  ["compra-de-usados", "Compra de usados"],
] as const;

const STORY_TAGS: Record<string, string[]> = {
  "erad-t8-quando-trocar-o-fluido": ["erad", "t8"],
  "xc60-t8-usado-o-que-observar": ["t8", "erad", "compra-de-usados"],
  "recall-como-consultar": ["recall"],
  "pilot-assist-na-pratica": ["pilot-assist"],
  "encontros-volvo-de-dezembro": ["encontros"],
  "volvo-cars-treina-robos-humanoides-hexagon-ghent": ["robotica"],
};

export async function seed(sql: Sql, log = console.log) {
  await sql.begin(async (tx) => {
    await tx.unsafe(`set local mbs.allow_audit_delete = 'on'`);
    await tx.unsafe(`
      truncate mbs.post_tags, mbs.post_models, mbs.post_revisions, mbs.posts, mbs.tags,
        mbs.categories, mbs.media, mbs.redirects, mbs.vehicle_generations, mbs.vehicle_models,
        mbs.profiles, mbs.audit_log, mbs.job_runs, mbs.job_locks, mbs.press_releases,
        mbs.inbound_emails, mbs.email_outbox, mbs.rate_limits, mbs.forum_sections, mbs.forum_categories,
        mbs.forum_topics, mbs.forum_posts, mbs.forum_edits, mbs.forum_reactions, mbs.forum_subscriptions,
        mbs.notifications restart identity cascade`);
    await tx.unsafe(`alter sequence mbs.forum_topic_number_seq restart with 1100`);
    await tx`update mbs.app_settings set value = 'false' where key = 'ads_enabled'`;

    // Taxonomy
    let order = 0;
    for (const m of MODELS) {
      const sample = sampleModels[m.id as keyof typeof sampleModels];
      await tx`
        insert into mbs.vehicle_models (id, name, family, body_types, parent_id, brazil, in_bmv, intro, engines_summary, sort_order)
        values (${m.id}, ${m.name}, ${familyOf(m.id)}, ${m.bodyTypes}, ${null}, ${m.brazil !== false}, true,
                ${sample?.intro ?? null}, ${tx.json(sample ? [...sample.engines] : [])}, ${order++})`;
    }
    for (const m of MODELS.filter((x) => x.parentId)) {
      await tx`update mbs.vehicle_models set parent_id = ${m.parentId!} where id = ${m.id}`;
    }
    for (const m of EXTRA_MODELS) {
      await tx`
        insert into mbs.vehicle_models (id, name, family, body_types, in_bmv, sort_order)
        values (${m.id}, ${m.name}, 'classicos', ${[...m.body_types]}, false, ${order++})`;
    }
    for (const m of MODELS) {
      let g = 0;
      for (const gen of m.generations) {
        await tx`
          insert into mbs.vehicle_generations (id, model_id, name, year_start, year_end, platform, brazil, sort_order)
          values (${gen.id}, ${m.id}, ${gen.name}, ${gen.yearStart}, ${gen.yearEnd}, ${gen.platform}, ${gen.brazil !== false}, ${g++})`;
      }
    }

    // People
    const [rafa] = await tx<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, bio)
      values ('rafa', 'Rafa', 'admin', 'Criador do Made by Sweden e do Buy My Volvo.') returning id`;
    const [redacao] = await tx<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, bio)
      values ('redacao', 'Redação', 'editor', 'Equipe do Made by Sweden.') returning id`;
    const authorId = (name: string) => (name === "Rafa" ? rafa!.id : redacao!.id);

    // Categories and tags
    const categoryId = new Map<string, string>();
    let c = 0;
    for (const cat of CATEGORIES) {
      const [row] = await tx<{ id: string }[]>`
        insert into mbs.categories (slug, name, sort_order) values (${cat.slug}, ${cat.name}, ${c++}) returning id`;
      categoryId.set(cat.name, row!.id);
    }
    const tagId = new Map<string, string>();
    for (const [slug, name] of TAGS) {
      const [row] = await tx<
        { id: string }[]
      >`insert into mbs.tags (slug, name) values (${slug}, ${name}) returning id`;
      tagId.set(slug, row!.id);
    }

    // Posts from the Phase 1 samples
    const insertPost = async (p: {
      type: string;
      status: string;
      slug: string;
      title: string;
      dek?: string | null;
      body: BodyDoc;
      author: string;
      category?: string;
      publishedAt?: Date | null;
      scheduledFor?: Date | null;
      extra?: Record<string, unknown>;
    }) => {
      const article =
        p.type === "page"
          ? null
          : getArticle(
              (Object.entries(TYPE).find(([, v]) => v === p.type)?.[0] ??
                "noticia") as Story["type"],
              p.slug,
            );
      const [row] = await tx<{ id: string }[]>`
        insert into mbs.posts (type, status, slug, title, dek, body, body_text, author_id, category_id,
          credit, source_name, source_url, is_press_release, applies_to, reviewed_at, forum_topic_url,
          published_at, scheduled_for)
        values (${p.type}, ${p.status}, ${p.slug}, ${p.title}, ${p.dek ?? null}, ${tx.json(p.body as never)},
          ${bodyToText(p.body)}, ${authorId(p.author)}, ${p.category ? (categoryId.get(p.category) ?? null) : null},
          ${article?.credit ?? null}, ${article?.source ? "Volvo Cars Global" : null}, ${article?.source?.url ?? null},
          ${Boolean(p.extra?.pressRelease)}, ${article?.appliesTo ? tx.json(article.appliesTo) : null},
          ${article?.reviewedAt ? brDate(article.reviewedAt) : null}, ${article?.forumTopic.href ?? null},
          ${p.publishedAt ?? null}, ${p.scheduledFor ?? null})
        returning id`;
      await tx`insert into mbs.post_revisions (post_id, version, title, dek, body, editor_id)
               values (${row!.id}, 1, ${p.title}, ${p.dek ?? null}, ${tx.json(p.body as never)}, ${authorId(p.author)})`;
      return row!.id;
    };

    for (const s of stories) {
      const id = await insertPost({
        type: TYPE[s.type],
        status: "published",
        slug: s.slug,
        title: s.title,
        dek: s.dek,
        body: storyBody(s),
        author: s.author,
        category: s.category,
        publishedAt: brDate(s.date),
        extra: { pressRelease: s.pressRelease },
      });
      if (s.type === "guia") await tx`update mbs.posts set featured = true where id = ${id}`;
      for (const name of s.models ?? []) {
        await tx`insert into mbs.post_models (post_id, model_id) values (${id}, ${name.toLowerCase()}) on conflict do nothing`;
      }
      for (const t of STORY_TAGS[s.slug] ?? []) {
        await tx`insert into mbs.post_tags (post_id, tag_id) values (${id}, ${tagId.get(t)!})`;
      }
    }

    // Workflow examples for the admin panel
    await insertPost({
      type: "feature",
      status: "scheduled",
      slug: "encontro-de-classicos-em-curitiba",
      title: "Encontro de clássicos em Curitiba: o que vimos",
      dek: "Amazons, 240s e um P1800 impecável numa manhã fria de domingo.",
      body: b.doc(b.p("Matéria de exemplo agendada para mostrar o fluxo de publicação.")),
      author: "Rafa",
      category: "Comunidade e Eventos",
      scheduledFor: new Date(Date.now() + 3 * 24 * 3600 * 1000),
    });
    await insertPost({
      type: "guide",
      status: "draft",
      slug: "como-escolher-pneus-para-o-xc40",
      title: "Como escolher pneus para o XC40",
      body: b.doc(b.p("Rascunho de exemplo: aparece só no painel.")),
      author: "Redação",
      category: "Manutenção e Guias",
    });
    await insertPost({
      type: "news",
      status: "in_review",
      slug: "agenda-de-encontros-de-janeiro",
      title: "Agenda de encontros de janeiro",
      body: b.doc(b.p("Notícia de exemplo em revisão.")),
      author: "Redação",
      category: "Comunidade e Eventos",
    });

    for (const page of PAGES) {
      await insertPost({
        type: "page",
        status: "published",
        slug: page.slug,
        title: page.title,
        body: page.body,
        author: "Redação",
        publishedAt: new Date("2026-11-28T12:00:00Z"),
      });
    }

    // A sample member with a garage (the profile the Phase 1 forum samples link to).
    const [marina] = await tx<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, city, uf, bio, onboarded_at, created_at)
      values ('marina.c', 'Marina C.', 'user', 'Campinas', 'SP',
        'Engenheira, dona de Volvo desde 2015. Gosto de viajar de carro e de entender como as coisas funcionam.',
        '2025-03-10T12:00:00Z', '2025-03-10T12:00:00Z')
      returning id`;
    await tx`
      insert into mbs.garage_vehicles (profile_id, model_id, generation_id, year, version, color, km, ownership, is_primary, sort_order)
      values
        (${marina!.id}, 'xc60', (select id from mbs.vehicle_generations where model_id = 'xc60' and year_start <= 2019
           and (year_end is null or year_end >= 2019) limit 1), 2019, 'T8 Inscription', 'Cinza Thunder', 92000, 'own', true, 1),
        (${marina!.id}, 'v40', null, 2015, 'T4 Dynamic', 'Branco Cristal', null, 'owned', false, 2)`;
    await tx`insert into mbs.email_preferences (profile_id) values (${marina!.id})`;

    // Press release pipeline: the real Hexagon release (fixtures/, anonymized) and
    // the news post above that came from it, plus an ignored e-mail.
    const raw = await readFile(
      path.join(process.cwd(), "fixtures/releases/2026-11-26-volvo-cars-hexagon-humanoids.eml"),
    );
    const email = await readEmail(raw);
    const release = extractRelease(email)!;
    const [source] = await tx<
      { id: string }[]
    >`select id from mbs.release_sources order by created_at limit 1`;
    const [post] = await tx<{ id: string; title: string; dek: string }[]>`
      select id, title, dek from mbs.posts where slug = 'volvo-cars-treina-robos-humanoides-hexagon-ghent'`;
    if (source && post) {
      // Release news is signed by its source (D-71).
      const [volvo] = await tx<{ id: string }[]>`
        insert into mbs.profiles (handle, display_name, role) values ('volvo-cars-global', 'Volvo Cars Global', 'user')
        returning id`;
      await tx`update mbs.posts set author_id = ${volvo!.id} where id = ${post.id}`;
      const [inbound] = await tx<{ id: string }[]>`
        insert into mbs.inbound_emails (message_id, from_address, subject, received_at, source_id, status, created_at)
        values (${email.messageId}, ${email.fromAddress}, ${email.subject}, ${email.date}, ${source.id}, 'release', ${email.date})
        returning id`;
      await tx`
        insert into mbs.press_releases (inbound_email_id, source_id, original_url, title, released_at, blocks, images,
          status, attempts, post_id, translation, created_at, translated_at)
        values (${inbound!.id}, ${source.id}, ${release.originalUrl}, ${release.title}, ${release.releasedAt},
          ${tx.json(release.blocks as never)}, ${tx.json(release.images as never)}, 'drafted', 1, ${post.id},
          ${tx.json({ title: post.title, dek: post.dek, notes: "" })}, ${email.date}, ${email.date})`;
      await tx`
        insert into mbs.inbound_emails (message_id, from_address, subject, received_at, status, created_at)
        values ('<exemplo-ignorado@example.com>', 'newsletter@example.com', 'Promoções da semana',
          ${email.date}, 'ignored', ${email.date})`;
    }

    await seedForum(tx);
  });

  const [{ count } = { count: "0" }] = await sql<
    { count: string }[]
  >`select count(*)::text as count from mbs.posts`;
  log(`• seed applied (${count} posts)`);
}
