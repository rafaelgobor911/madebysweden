/**
 * The real structure of the site, shared by the fictitious seed (local, tests,
 * staging) and the production bootstrap (`npm run db:bootstrap`, Phase 9):
 * content categories (plan 4.x), the forum sections and areas Rafa approved
 * (ARQUITETURA.md, 8), the institutional pages, the model taxonomy (copy of
 * BMV's + MBS extras, D-09) and the welcome topics. Nothing here is fictitious.
 */
import { b, type BodyDoc } from "../../src/lib/content/body";
import { MODELS } from "../../src/lib/taxonomy/bmv-data";
import { EXTRA_MODELS, familyOf } from "../../src/lib/taxonomy/extra";

import type postgres from "postgres";

type Tx = postgres.TransactionSql;

export const CONTENT_CATEGORIES = [
  { slug: "lancamentos", name: "Lançamentos" },
  { slug: "eletricos-e-hibridos", name: "Elétricos e Híbridos" },
  { slug: "mercado-brasil", name: "Mercado Brasil" },
  { slug: "tecnologia-e-seguranca", name: "Tecnologia e Segurança" },
  { slug: "classicos", name: "Clássicos" },
  { slug: "manutencao-e-guias", name: "Manutenção e Guias" },
  { slug: "comunidade-e-eventos", name: "Comunidade e Eventos" },
] as const;

export const FORUM_SECTIONS = [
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
export const FORUM_CATEGORIES: [string, string, string, string | null, string[], boolean?][] = [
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

/** Institutional pages (editable later in the panel). */
export const PAGES: { slug: string; title: string; body: BodyDoc }[] = [
  {
    slug: "sobre",
    title: "Sobre o Made by Sweden",
    body: b.doc(
      b.p(
        "O Made by Sweden é um portal independente, feito por entusiastas de Volvo no Brasil, para quem tem, já teve ou quer ter um Volvo.",
      ),
      b.h2("O que tem aqui"),
      b.ul([
        "Notícias e lançamentos, sempre com a fonte e o crédito das imagens.",
        "Matérias e guias técnicos para quem usa e mantém um Volvo.",
        "Uma página para cada modelo, com as gerações, os textos e as discussões dos donos.",
        "O fórum da comunidade, organizado por modelo, por mecânica e por projeto.",
        "Classificados de peças e acessórios entre membros.",
      ]),
      b.h2("E os carros à venda?"),
      b.p(
        "Carros são anunciados no Buy My Volvo (buymyvolvo.com.br), o site de compra e venda do mesmo ecossistema. As páginas de modelo mostram os carros de lá.",
      ),
      b.h2("Independente"),
      b.p(
        "O Made by Sweden não tem vínculo com a Volvo Car Corporation nem com a Volvo Car Brasil. Volvo e os nomes dos modelos são marcas dos seus titulares, citadas apenas de forma descritiva.",
      ),
      b.h2("Fale com a gente"),
      b.p("Pelo e-mail falecom@madebysweden.com.br ou pelo Instagram @madebysweden.br."),
    ),
  },
  {
    slug: "contato",
    title: "Contato",
    body: b.doc(
      b.p(
        "Fale com a equipe pelo e-mail falecom@madebysweden.com.br ou pelo Instagram @madebysweden.br.",
      ),
      b.h2("Seus dados"),
      b.p(
        "Pedidos sobre os seus dados pessoais vão para o mesmo e-mail. Para exportar ou excluir a sua conta, use Minha conta → Privacidade e dados.",
      ),
      b.h2("Algo errado no fórum ou nos classificados?"),
      b.p("Use o botão Denunciar no próprio post ou anúncio: ele chega direto à equipe."),
    ),
  },
];

/**
 * Models and generations: the copy of BMV's taxonomy plus the MBS classics.
 * Inserts what is missing and never changes what exists (the panel edits it,
 * D-56). `extras` adds hub intros and engines (the seed's Phase 1 samples only).
 */
export async function insertTaxonomy(
  tx: Tx,
  extras: Partial<Record<string, { intro?: string; engines?: readonly unknown[] }>> = {},
) {
  let order = 0;
  for (const m of MODELS) {
    const extra = extras[m.id];
    await tx`
      insert into mbs.vehicle_models (id, name, family, body_types, parent_id, brazil, in_bmv, intro, engines_summary, sort_order)
      values (${m.id}, ${m.name}, ${familyOf(m.id)}, ${m.bodyTypes}, ${null}, ${m.brazil !== false}, true,
              ${extra?.intro ?? null}, ${tx.json((extra?.engines ? [...extra.engines] : []) as never)}, ${order++})
      on conflict (id) do nothing`;
  }
  for (const m of MODELS.filter((x) => x.parentId)) {
    await tx`update mbs.vehicle_models set parent_id = ${m.parentId!} where id = ${m.id} and parent_id is null`;
  }
  for (const m of EXTRA_MODELS) {
    await tx`
      insert into mbs.vehicle_models (id, name, family, body_types, in_bmv, sort_order)
      values (${m.id}, ${m.name}, 'classicos', ${[...m.body_types]}, false, ${order++})
      on conflict (id) do nothing`;
  }
  for (const m of MODELS) {
    let g = 0;
    for (const gen of m.generations) {
      await tx`
        insert into mbs.vehicle_generations (id, model_id, name, year_start, year_end, platform, brazil, sort_order)
        values (${gen.id}, ${m.id}, ${gen.name}, ${gen.yearStart}, ${gen.yearEnd}, ${gen.platform}, ${gen.brazil !== false}, ${g++})
        on conflict (id) do nothing`;
    }
  }
}

/** The team's byline on the welcome topics (a profile without login; the handle is reserved). */
export const TEAM = { handle: "equipe", name: "Equipe Made by Sweden" } as const;

const SAFETY =
  "As respostas são de membros da comunidade. Em itens de segurança (freios, direção, suspensão e a parte de alta tensão de híbridos e elétricos), confirme com um profissional.";

/**
 * The pinned, closed welcome topic of an area: what goes there and how to post.
 * Null for "Notícias e matérias", whose topics are the site's articles (D-85).
 */
export function welcomeTopic(
  section: string,
  slug: string,
  name: string,
  description: string | null,
): { title: string; body: BodyDoc } | null {
  if (slug === "noticias-e-materias") return null;
  const intro = description ? [b.p(description)] : [];
  const search =
    "Antes de abrir um tópico, use a busca do fórum: talvez alguém já tenha passado pelo mesmo.";
  if (slug === "apresentacoes") {
    return {
      title: "Boas-vindas! Comece por aqui",
      body: b.doc(
        b.p(
          "Esta é a área para se apresentar. Abra um tópico novo contando quem você é, de onde é e qual é (ou foi) o seu Volvo: modelo, ano e versão. Foto do carro é bem-vinda.",
        ),
        b.p(
          "A primeira participação de cada membro é a apresentação: a equipe confere e aprova, e então o fórum inteiro fica liberado para você.",
        ),
        b.ul([
          "Cadastre o carro na sua garagem, no perfil: ele aparece ao lado do seu nome em todos os posts e ajuda nas respostas.",
          "Leia as Regras do fórum (link no rodapé) antes de começar.",
        ]),
      ),
    };
  }
  if (section === "comunidade") {
    const extra =
      slug === "encontros-e-eventos"
        ? [
            b.p(
              "Para divulgar um encontro, abra um tópico do tipo Evento, com a data, o horário e o local: ele ganha um quadro próprio no alto do tópico.",
            ),
          ]
        : [];
    return {
      title: `Sobre a área ${name}`,
      body: b.doc(...intro, ...extra, b.p(search)),
    };
  }
  if (section === "modelos") {
    return {
      title: `Bem-vindo à área ${name}`,
      body: b.doc(
        b.p(
          `Aqui fica a experiência de dono: uso no dia a dia, consumo, viagens, impressões e dúvidas sobre ${name}.`,
        ),
        b.ul([
          "Informe o ano, a versão e o motor do carro no tópico (há campos para isso): as respostas ficam mais certeiras.",
          "Defeitos de mecânica e elétrica também têm áreas por motor e plataforma, na seção Técnico.",
          "Peças e acessórios vão nos Classificados; carros à venda, no Buy My Volvo.",
        ]),
        b.p(search),
      ),
    };
  }
  if (section === "tecnico") {
    return {
      title: `Como pedir ajuda em ${name}`,
      body: b.doc(
        ...intro,
        b.ul([
          "No título, o sintoma e o carro, por exemplo: “Barulho na traseira, XC60 T8 2019”.",
          "No texto: ano, versão, motor, quilometragem, quando o problema aparece e o que já foi feito.",
          "Quando resolver, marque a resposta que ajudou como solução: ela fica em destaque para quem vier depois.",
        ]),
        b.p(SAFETY),
      ),
    };
  }
  if (section === "projetos") {
    return slug === "diarios-de-projeto"
      ? {
          title: "Como contar o seu projeto",
          body: b.doc(
            ...intro,
            b.p(
              "Um tópico por projeto, atualizado com novas respostas: fotos, etapas, o que deu certo e o que você faria diferente.",
            ),
          ),
        }
      : {
          title: `Sobre a área ${name}`,
          body: b.doc(
            ...intro,
            b.p("Mostre o que mudou no seu Volvo, com fotos, e conte de onde vieram as peças."),
            b.p(SAFETY),
          ),
        };
  }
  if (slug === "avisos") {
    return {
      title: "Bem-vindo ao Made by Sweden",
      body: b.doc(
        b.p(
          "Este é o fórum da comunidade Volvo do Made by Sweden: experiência por modelo, ajuda técnica por motor e plataforma, projetos, encontros e classificados de peças.",
        ),
        b.p(
          "Comece pela área Apresentações, leia as Regras do fórum e cadastre o seu carro na garagem. Os avisos da equipe aparecem aqui.",
        ),
      ),
    };
  }
  return {
    title: `Sobre a área ${name}`,
    body: b.doc(
      ...intro,
      slug === "sugestoes"
        ? b.p("Uma sugestão por tópico: diga o que gostaria de ver no site e por quê.")
        : b.p(search),
    ),
  };
}
