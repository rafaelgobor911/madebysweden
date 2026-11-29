/**
 * Forum seed: the structure Rafa approved (ARQUITETURA.md, 8) and the Phase 1
 * sample topics, now as data. Members, posts and reactions are fictitious.
 */
import { b, bodyToText, type BodyDoc } from "../../src/lib/content/body";
import { ensureArticleTopic } from "../../src/lib/forum/articles";

import type postgres from "postgres";

type Tx = postgres.TransactionSql;

const SECTIONS = [
  {
    id: "comunidade",
    name: "Comunidade",
    description: "Para se apresentar, contar histórias e combinar encontros.",
  },
  {
    id: "modelos",
    name: "Experiência por modelo",
    description: "Como é ter cada Volvo no dia a dia, separado por família.",
  },
  {
    id: "tecnico",
    name: "Técnico por motor e plataforma",
    description: "Manutenção, defeitos e soluções, separados pela mecânica.",
  },
  {
    id: "projetos",
    name: "Customização e projetos",
    description: "Modificações e diários de projeto.",
  },
  { id: "sobre", name: "Sobre o site", description: "Avisos da equipe e sugestões." },
];

/** [section, slug, name, description, models, staffOnly] */
const CATEGORIES: [string, string, string, string | null, string[], boolean?][] = [
  [
    "comunidade",
    "apresentacoes",
    "Apresentações",
    "Chegou agora? Conte quem você é e qual é o seu Volvo.",
    [],
  ],
  [
    "comunidade",
    "dia-a-dia-e-viagens",
    "Dia a dia e viagens",
    "Histórias de estrada, consumo, viagens longas.",
    [],
  ],
  [
    "comunidade",
    "encontros-e-eventos",
    "Encontros e eventos",
    "Encontros, passeios e eventos pelo Brasil.",
    [],
  ],
  ["comunidade", "geral", "Geral", "O que não se encaixa nas outras áreas.", []],
  [
    "comunidade",
    "noticias-e-materias",
    "Notícias e matérias",
    "Cada notícia, matéria e guia do site ganha um tópico aqui: os comentários ficam no fórum.",
    [],
    true,
  ],
  [
    "modelos",
    "classicos-amazon-pv-p1800",
    "Amazon, PV, P1800, 140 e 164",
    "Clássicos",
    ["amazon", "pv", "p1800", "140", "164"],
  ],
  ["modelos", "240-260", "240 e 260", "Clássicos", ["240", "260"]],
  ["modelos", "700-900", "740, 760, 940 e 960", "Clássicos", ["740", "760", "940", "960"]],
  [
    "modelos",
    "850-s70-v70-c70",
    "850, S70, V70 e C70 (1ª geração)",
    "Clássicos",
    ["850", "s70", "v70", "c70"],
  ],
  [
    "modelos",
    "s40-v40-v50-c30-c70",
    "S40, V40 perua, V50, C30 e C70 (2ª geração)",
    "Linha 2000–2018",
    ["s40", "v40", "v50", "c30", "c70"],
  ],
  [
    "modelos",
    "s60-v70-xc70-s80",
    "S60, V70, XC70 e S80",
    "Linha 2000–2018",
    ["s60", "v70", "xc70", "s80"],
  ],
  ["modelos", "xc60-1", "XC60 1ª geração (2009–2017)", "Linha 2000–2018", ["xc60"]],
  ["modelos", "xc90-1", "XC90 1ª geração (2003–2014)", "Linha 2000–2018", ["xc90"]],
  [
    "modelos",
    "v40-v40-cc",
    "V40 e V40 Cross Country (2013–2019)",
    "Linha 2000–2018",
    ["v40", "v40-cc"],
  ],
  ["modelos", "xc40", "XC40", "Linha atual", ["xc40"]],
  ["modelos", "xc60-2", "XC60 (desde 2018)", "Linha atual", ["xc60"]],
  ["modelos", "xc90-2", "XC90 (desde 2015)", "Linha atual", ["xc90"]],
  ["modelos", "s60-v60-s90", "S60, V60 e S90", "Linha atual", ["s60", "v60", "s90"]],
  ["modelos", "ex30", "EX30", "Elétricos", ["ex30"]],
  [
    "modelos",
    "ex40-ec40-ex90-es90",
    "EX40, EC40, EX90 e ES90",
    "Elétricos (inclui XC40 e C40 Recharge elétricos)",
    ["ex40", "ec40", "c40", "ex90", "es90"],
  ],
  ["tecnico", "tecnico-classicos", "Clássicos", "Redblock e a mecânica dos clássicos.", []],
  [
    "tecnico",
    "4-cilindros-era-ford",
    "4 cilindros da era Ford",
    "2.0 Duratec (B4204S3) do C30, S40 e V50; 1.6 turbo de 180 cv (B4164T) e 2.0 turbo de 240 cv (B4204T7) da linha 2011–2015, com o câmbio Powershift de dupla embreagem (MPS6).",
    [],
  ],
  ["tecnico", "5-e-6-cilindros", "5 e 6 cilindros", null, []],
  ["tecnico", "drive-e", "Drive-E (4 cilindros)", null, []],
  ["tecnico", "hibridos-t8", "Híbridos (T8)", "Motor elétrico, bateria, ERAD e recarga.", []],
  ["tecnico", "eletricos", "Elétricos", "Bateria, recarga e software dos elétricos.", []],
  ["tecnico", "cambio-e-tracao", "Câmbio e tração", "Geartronic, Powershift, AWD.", []],
  ["tecnico", "eletrica-e-eletronica", "Elétrica e eletrônica", null, []],
  ["tecnico", "suspensao-freios-rodas", "Suspensão, freios e rodas", null, []],
  ["projetos", "customizacao", "Customização", null, []],
  [
    "projetos",
    "diarios-de-projeto",
    "Diários de projeto",
    "Restaurações e projetos contados passo a passo.",
    [],
  ],
  ["sobre", "avisos", "Avisos", "Comunicados da equipe.", [], true],
  ["sobre", "sugestoes", "Sugestões", "Ideias para o site.", []],
];

/** Sample members of the Phase 1 threads, with the car next to their name. */
const MEMBERS = [
  {
    handle: "tecnico.ricardo",
    name: "Ricardo",
    city: "São Paulo",
    uf: "SP",
    since: "2025-01-12",
    car: ["xc90", 2018, "T8", "Preto Onyx"],
  },
  {
    handle: "joao_eletrico",
    name: "João",
    city: "Florianópolis",
    uf: "SC",
    since: "2025-08-03",
    car: ["ex30", 2025, "Twin Motor", "Azul Nuvem"],
  },
  {
    handle: "seu.ademir",
    name: "Ademir",
    city: "Porto Alegre",
    uf: "RS",
    since: "2025-02-20",
    car: ["240", 1989, "GL", "Vermelho"],
  },
  {
    handle: "rodrigo.s60",
    name: "Rodrigo",
    city: "Belo Horizonte",
    uf: "MG",
    since: "2025-06-15",
    car: ["s60", 2012, "T5", "Prata"],
  },
  {
    handle: "clube.pr",
    name: "Clube Volvo PR",
    city: "Curitiba",
    uf: "PR",
    since: "2025-04-01",
    car: ["xc90", 2017, "T6", "Branco"],
  },
] as const;

const at = (iso: string) => new Date(iso);

export async function seedForum(tx: Tx) {
  for (const [i, s] of SECTIONS.entries()) {
    await tx`insert into mbs.forum_sections (id, name, description, sort_order) values (${s.id}, ${s.name}, ${s.description}, ${i})`;
  }
  const models = new Set(
    (await tx<{ id: string }[]>`select id from mbs.vehicle_models`).map((m) => m.id),
  );
  const category = new Map<string, string>();
  for (const [i, [section, slug, name, description, ids, staffOnly]] of CATEGORIES.entries()) {
    const [row] = await tx<{ id: string }[]>`
      insert into mbs.forum_categories (section_id, slug, name, description, model_ids, staff_only, sort_order)
      values (${section}, ${slug}, ${name}, ${description}, ${ids.filter((id) => models.has(id))}, ${staffOnly ?? false}, ${i})
      returning id`;
    category.set(slug, row!.id);
  }

  await ensureSampleMember(tx);
  const profile = new Map<string, string>();
  for (const [handle] of [["marina.c"], ["rafa"]]) {
    const [row] = await tx<{ id: string }[]>`select id from mbs.profiles where handle = ${handle}`;
    if (row) profile.set(handle!, row.id);
  }
  for (const m of MEMBERS) {
    const [row] = await tx<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, city, uf, onboarded_at, created_at)
      values (${m.handle}, ${m.name}, 'user', ${m.city}, ${m.uf}, ${at(m.since)}, ${at(m.since)}) returning id`;
    profile.set(m.handle, row!.id);
    const [model, year, version, color] = m.car;
    await tx`
      insert into mbs.garage_vehicles (profile_id, model_id, generation_id, year, version, color, ownership, is_primary)
      values (${row!.id}, ${model}, (select id from mbs.vehicle_generations where model_id = ${model}
        and year_start <= ${year} and (year_end is null or year_end >= ${year}) limit 1),
        ${year}, ${version}, ${color}, 'own', true)`;
    await tx`insert into mbs.email_preferences (profile_id) values (${row!.id})`;
  }

  const topic = async (t: {
    number: number;
    category: string;
    author: string;
    kind: "discussion" | "question" | "project" | "event";
    title: string;
    slug: string;
    body: BodyDoc;
    createdAt: string;
    model?: string;
    year?: number;
    engine?: string;
    km?: number;
    pinned?: boolean;
    eventStartsAt?: string;
    eventPlace?: string;
    articleSlug?: string;
    views: number;
  }) => {
    const [row] = await tx<{ id: string }[]>`
      insert into mbs.forum_topics (number, category_id, author_id, kind, title, slug, body, body_text,
        model_id, generation_id, year, engine, km, pinned, event_starts_at, event_place, article_post_id,
        views_count, last_post_at, last_post_author_id, created_at)
      values (${t.number}, ${category.get(t.category)!}, ${profile.get(t.author)!}, ${t.kind}, ${t.title}, ${t.slug},
        ${tx.json(t.body as never)}, ${bodyToText(t.body)}, ${t.model ?? null},
        ${t.model && t.year ? tx`(select id from mbs.vehicle_generations where model_id = ${t.model} and year_start <= ${t.year} and (year_end is null or year_end >= ${t.year}) limit 1)` : null},
        ${t.year ?? null}, ${t.engine ?? null}, ${t.km ?? null}, ${t.pinned ?? false},
        ${t.eventStartsAt ? at(t.eventStartsAt) : null}, ${t.eventPlace ?? null},
        ${t.articleSlug ? tx`(select id from mbs.posts where slug = ${t.articleSlug} limit 1)` : null},
        ${t.views}, ${at(t.createdAt)}, ${profile.get(t.author)!}, ${at(t.createdAt)})
      returning id`;
    await tx`insert into mbs.forum_subscriptions (profile_id, topic_id) values (${profile.get(t.author)!}, ${row!.id})`;
    return row!.id;
  };
  const reply = async (
    topicId: string,
    author: string,
    body: BodyDoc,
    createdAt: string,
    quote?: string,
  ) => {
    const [row] = await tx<{ id: string }[]>`
      insert into mbs.forum_posts (topic_id, author_id, body, body_text, quote_post_id, created_at)
      values (${topicId}, ${profile.get(author)!}, ${tx.json(body as never)}, ${bodyToText(body)}, ${quote ?? null}, ${at(createdAt)})
      returning id`;
    await tx`insert into mbs.forum_subscriptions (profile_id, topic_id) values (${profile.get(author)!}, ${topicId})
             on conflict do nothing`;
    return row!.id;
  };
  const react = async (
    kind: "topic" | "post",
    id: string,
    who: string[],
    type: "like" | "useful",
  ) => {
    for (const h of who) {
      await tx`insert into mbs.forum_reactions (target_kind, target_id, profile_id, kind)
               values (${kind}, ${id}, ${profile.get(h)!}, ${type}) on conflict do nothing`;
    }
  };

  // The ERAD question (Phase 1 thread), solved, linked to the guide.
  const erad = await topic({
    number: 1042,
    category: "hibridos-t8",
    author: "marina.c",
    kind: "question",
    title: "Barulho no ERAD do XC60 T8 2019: alguém já trocou o fluido?",
    slug: "barulho-no-erad-do-xc60-t8-2019",
    body: b.doc(
      b.p(
        "Pessoal, de uns dias para cá apareceu um zumbido vindo da traseira quando o carro anda só no modo elétrico, entre 30 e 50 km/h. Some quando o motor a gasolina entra.",
      ),
      b.p(
        "O carro está com 92 mil km e nunca trocou o fluido do ERAD. Alguém já passou por isso? Vale fazer a troca preventiva antes de pensar em coisa pior?",
      ),
    ),
    createdAt: "2026-11-26T09:14:00-03:00",
    model: "xc60",
    year: 2019,
    engine: "T8",
    km: 92000,
    articleSlug: "erad-t8-quando-trocar-o-fluido",
    views: 1840,
  });
  const ricardo = await reply(
    erad,
    "tecnico.ricardo",
    b.doc(
      b.p(
        "Passei exatamente por isso no meu XC90. Fiz a troca do fluido numa oficina especializada e o zumbido diminuiu bastante na mesma semana.",
      ),
      b.p(
        "Antes de tudo, peça para verificarem se há atualização de software pendente e se existe boletim técnico para o seu chassi. Leve o histórico de revisões.",
      ),
    ),
    "2026-11-26T11:02:00-03:00",
  );
  const joao = await reply(
    erad,
    "joao_eletrico",
    b.doc(
      b.p(
        "Isso! No meu caso, uma atualização resolveu um ruído parecido. Vale começar pelo mais simples.",
      ),
    ),
    "2026-11-26T14:40:00-03:00",
    ricardo,
  );
  await reply(
    erad,
    "marina.c",
    b.doc(
      b.p(
        "Atualizando: fiz a troca do fluido e a atualização de software. O zumbido sumiu. Marquei a resposta do Ricardo como solução. Obrigada, pessoal!",
      ),
    ),
    "2026-11-28T08:30:00-03:00",
  );
  await tx`update mbs.forum_topics set solution_post_id = ${ricardo} where id = ${erad}`;
  await react("topic", erad, ["tecnico.ricardo", "joao_eletrico", "rodrigo.s60"], "like");
  await react(
    "post",
    ricardo,
    ["marina.c", "joao_eletrico", "rodrigo.s60", "seu.ademir"],
    "useful",
  );
  await react("post", ricardo, ["marina.c", "joao_eletrico"], "like");
  await react("post", joao, ["marina.c"], "useful");

  const trip = await topic({
    number: 1038,
    category: "ex30",
    author: "joao_eletrico",
    kind: "discussion",
    title: "Primeira viagem longa com o EX30: São Paulo a Florianópolis",
    slug: "primeira-viagem-longa-com-o-ex30-sao-paulo-a-florianopolis",
    body: b.doc(
      b.p(
        "Fiz a primeira viagem longa com o EX30 e quis registrar como foi: paradas para recarga, quanto tempo levou e o que eu faria diferente.",
      ),
      b.p(
        "Planejei as paradas antes de sair e deixei uma folga de bateria entre um carregador e outro. Quem já fez esse trecho, como planejou?",
      ),
    ),
    createdAt: "2026-11-25T19:20:00-03:00",
    model: "ex30",
    year: 2025,
    views: 2650,
  });
  await reply(
    trip,
    "marina.c",
    b.doc(
      b.p(
        "Que legal! Também gosto de deixar uma folga entre as paradas. Você usou o planejador de rotas do carro ou um aplicativo?",
      ),
    ),
    "2026-11-25T21:05:00-03:00",
  );
  await reply(
    trip,
    "joao_eletrico",
    b.doc(b.p("Usei o do carro e conferi as paradas num aplicativo antes de sair. Funcionou bem.")),
    "2026-11-26T08:10:00-03:00",
  );
  await react("topic", trip, ["marina.c", "tecnico.ricardo", "clube.pr"], "like");

  const project = await topic({
    number: 871,
    category: "diarios-de-projeto",
    author: "seu.ademir",
    kind: "project",
    title: "Diário de projeto: restauração de um 240 GL 1989",
    slug: "diario-de-projeto-restauracao-de-um-240-gl-1989",
    body: b.doc(
      b.p(
        "Comprei este 240 GL parado havia anos e vou contar aqui a restauração, etapa por etapa.",
      ),
      b.p(
        "Primeira etapa: tirar o carro do lugar, avaliar a lataria e fazer a lista do que precisa ser trocado.",
      ),
    ),
    createdAt: "2026-10-02T10:00:00-03:00",
    model: "240",
    year: 1989,
    views: 9310,
  });
  await reply(
    project,
    "seu.ademir",
    b.doc(
      b.p(
        "Atualização: lataria avaliada. Pouca ferrugem, só nos cantos de sempre. Próximo passo é a parte elétrica.",
      ),
    ),
    "2026-11-27T17:45:00-03:00",
  );
  await react("topic", project, ["marina.c", "rodrigo.s60", "clube.pr", "tecnico.ricardo"], "like");

  const gearbox = await topic({
    number: 1031,
    category: "cambio-e-tracao",
    author: "rodrigo.s60",
    kind: "question",
    title: "S60 T5 2012 dando trancos na troca de marcha",
    slug: "s60-t5-2012-dando-trancos-na-troca-de-marcha",
    body: b.doc(
      b.p(
        "Meu S60 T5 2012 começou a dar trancos nas trocas da primeira para a segunda, principalmente com o carro frio. Alguém já passou por isso? Por onde começar?",
      ),
    ),
    createdAt: "2026-11-27T07:50:00-03:00",
    model: "s60",
    year: 2012,
    engine: "T5",
    views: 520,
  });
  await reply(
    gearbox,
    "tecnico.ricardo",
    b.doc(
      b.p(
        "Comece pelo histórico: o fluido do câmbio já foi trocado alguma vez? E veja se há atualização de software pendente para o câmbio.",
      ),
    ),
    "2026-11-27T09:30:00-03:00",
  );

  await topic({
    number: 1036,
    category: "encontros-e-eventos",
    author: "clube.pr",
    kind: "event",
    title: "Encontro Volvo em Curitiba, 14/12",
    slug: "encontro-volvo-em-curitiba-14-12",
    body: b.doc(
      b.p(
        "Encontro aberto a todos os donos de Volvo, de qualquer ano. Traga o seu carro e a família. Confirme a presença respondendo aqui.",
      ),
    ),
    createdAt: "2026-11-20T12:00:00-03:00",
    pinned: true,
    eventStartsAt: "2026-12-14T09:00:00-03:00",
    eventPlace: "Curitiba (PR), local a confirmar",
    views: 980,
  });

  // Counters and "last post" of every topic and category.
  await tx`
    update mbs.forum_topics t set
      replies_count = (select count(*) from mbs.forum_posts p where p.topic_id = t.id and p.status = 'visible'),
      last_post_at = coalesce((select max(created_at) from mbs.forum_posts p where p.topic_id = t.id), t.created_at),
      last_post_author_id = coalesce((select author_id from mbs.forum_posts p where p.topic_id = t.id order by created_at desc limit 1), t.author_id)`;
  await tx`
    update mbs.forum_categories c set
      topics_count = (select count(*) from mbs.forum_topics t where t.category_id = c.id and t.status in ('open', 'closed')),
      posts_count = (select count(*) from mbs.forum_topics t where t.category_id = c.id and t.status in ('open', 'closed'))
        + (select count(*) from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
           where t.category_id = c.id and p.status = 'visible' and t.status in ('open', 'closed')),
      last_post_at = (select max(t.last_post_at) from mbs.forum_topics t where t.category_id = c.id and t.status in ('open', 'closed'))`;

  // The ERAD guide points to its forum topic (article ↔ topic); every other
  // published post gets its own topic in "Notícias e matérias" (D-85).
  await tx`update mbs.posts set forum_topic_url = '/forum/t/barulho-no-erad-do-xc60-t8-2019-1042'
           where slug = 'erad-t8-quando-trocar-o-fluido'`;
  const published = await tx<{ id: string }[]>`
    select id from mbs.posts where status = 'published' and type <> 'page' and forum_topic_url is null
    order by published_at`;
  for (const p of published) await ensureArticleTopic(tx, p.id);
}

/**
 * The sample member of Phase 4 (Campinas/SP, XC60 T8 2019). Created here when
 * missing, so a staging database seeded before Phase 4 gets her with the forum.
 */
export async function ensureSampleMember(tx: Tx) {
  const [existing] = await tx`select 1 from mbs.profiles where handle = 'marina.c'`;
  if (existing) return;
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
}
