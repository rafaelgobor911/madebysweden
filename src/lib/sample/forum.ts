/** Phase 1 sample forum (structure approved on 28/11/2026; counts and posts are fictitious). */

export interface ForumCategory {
  slug: string;
  name: string;
  description?: string;
  topics: number;
  posts: number;
  last?: { title: string; when: string };
}

export interface ForumGroup {
  name: string;
  description: string;
  categories: ForumCategory[];
}

export const forumGroups: ForumGroup[] = [
  {
    name: "Comunidade",
    description: "Para se apresentar, contar histórias e combinar encontros.",
    categories: [
      {
        slug: "apresentacoes",
        name: "Apresentações",
        topics: 214,
        posts: 1890,
        last: { title: "Oi, pessoal! Acabei de pegar um EX30", when: "há 20 min" },
      },
      {
        slug: "dia-a-dia-e-viagens",
        name: "Dia a dia e viagens",
        topics: 132,
        posts: 2405,
        last: { title: "Primeira viagem longa com o EX30", when: "há 5 h" },
      },
      {
        slug: "encontros-e-eventos",
        name: "Encontros e eventos",
        topics: 41,
        posts: 610,
        last: { title: "Encontro em Curitiba, 14/12", when: "ontem" },
      },
      { slug: "geral", name: "Geral", topics: 98, posts: 1320 },
    ],
  },
  {
    name: "Experiência por modelo",
    description: "Como é ter cada Volvo no dia a dia, separado por família.",
    categories: [
      {
        slug: "classicos-amazon-pv-p1800",
        name: "Amazon, PV, P1800, 140 e 164",
        description: "Clássicos",
        topics: 37,
        posts: 410,
      },
      {
        slug: "240-260",
        name: "240 e 260",
        description: "Clássicos",
        topics: 66,
        posts: 1210,
        last: { title: "Diário de projeto: restauração de um 240 GL 1989", when: "ontem" },
      },
      {
        slug: "700-900",
        name: "740, 760, 940 e 960",
        description: "Clássicos",
        topics: 29,
        posts: 380,
      },
      {
        slug: "850-s70-v70-c70",
        name: "850, S70, V70 e C70 (1ª geração)",
        description: "Clássicos",
        topics: 52,
        posts: 790,
      },
      {
        slug: "s40-v40-v50-c30-c70",
        name: "S40, V40 perua, V50, C30 e C70 (2ª geração)",
        description: "Linha 2000–2018",
        topics: 88,
        posts: 1104,
      },
      {
        slug: "s60-v70-xc70-s80",
        name: "S60, V70, XC70 e S80",
        description: "Linha 2000–2018",
        topics: 75,
        posts: 980,
      },
      {
        slug: "xc60-1",
        name: "XC60 1ª geração (2009–2017)",
        description: "Linha 2000–2018",
        topics: 143,
        posts: 2210,
      },
      {
        slug: "xc90-1",
        name: "XC90 1ª geração (2003–2014)",
        description: "Linha 2000–2018",
        topics: 61,
        posts: 870,
      },
      {
        slug: "v40-v40-cc",
        name: "V40 e V40 Cross Country (2013–2019)",
        description: "Linha 2000–2018",
        topics: 97,
        posts: 1350,
      },
      { slug: "xc40", name: "XC40", description: "Linha atual", topics: 120, posts: 1640 },
      {
        slug: "xc60-2",
        name: "XC60 (desde 2018)",
        description: "Linha atual",
        topics: 188,
        posts: 3120,
        last: { title: "Atualização de software do Google built-in", when: "há 1 h" },
      },
      {
        slug: "xc90-2",
        name: "XC90 (desde 2015)",
        description: "Linha atual",
        topics: 102,
        posts: 1530,
      },
      {
        slug: "s60-v60-s90",
        name: "S60, V60 e S90",
        description: "Linha atual",
        topics: 84,
        posts: 1010,
      },
      {
        slug: "ex30",
        name: "EX30",
        description: "Elétricos",
        topics: 156,
        posts: 2280,
        last: { title: "Primeira viagem longa com o EX30", when: "há 5 h" },
      },
      {
        slug: "ex40-ec40-ex90-es90",
        name: "EX40, EC40, EX90 e ES90",
        description: "Elétricos",
        topics: 71,
        posts: 905,
      },
    ],
  },
  {
    name: "Técnico por motor e plataforma",
    description: "Manutenção, defeitos e soluções, separados pela mecânica.",
    categories: [
      { slug: "tecnico-classicos", name: "Clássicos", topics: 58, posts: 820 },
      {
        slug: "4-cilindros-era-ford",
        name: "4 cilindros da era Ford",
        description: "Duratec e EcoBoost",
        topics: 64,
        posts: 930,
      },
      { slug: "5-e-6-cilindros", name: "5 e 6 cilindros", topics: 112, posts: 1740 },
      { slug: "drive-e", name: "Drive-E (4 cilindros)", topics: 95, posts: 1380 },
      {
        slug: "hibridos-t8",
        name: "Híbridos (T8)",
        topics: 131,
        posts: 2050,
        last: { title: "Barulho no ERAD do XC60 T8 2019", when: "há 2 h" },
      },
      { slug: "eletricos", name: "Elétricos", topics: 77, posts: 1020 },
      {
        slug: "cambio-e-tracao",
        name: "Câmbio e tração",
        description: "Geartronic, Powershift, AWD",
        topics: 49,
        posts: 640,
        last: { title: "S60 T5 2012 dando trancos na troca de marcha", when: "ontem" },
      },
      { slug: "eletrica-e-eletronica", name: "Elétrica e eletrônica", topics: 103, posts: 1490 },
      {
        slug: "suspensao-freios-rodas",
        name: "Suspensão, freios e rodas",
        topics: 81,
        posts: 1110,
      },
    ],
  },
  {
    name: "Customização e projetos",
    description: "Modificações e diários de projeto.",
    categories: [
      { slug: "customizacao", name: "Customização", topics: 46, posts: 720 },
      { slug: "diarios-de-projeto", name: "Diários de projeto", topics: 23, posts: 1650 },
    ],
  },
  {
    name: "Classificados",
    description: "Peças e acessórios. Carros ficam no Buy My Volvo.",
    categories: [
      { slug: "pecas-e-acessorios", name: "Peças e acessórios", topics: 64, posts: 240 },
    ],
  },
  {
    name: "Sobre o site",
    description: "Avisos da equipe e sugestões.",
    categories: [
      { slug: "avisos", name: "Avisos", topics: 6, posts: 40 },
      { slug: "sugestoes", name: "Sugestões", topics: 19, posts: 150 },
    ],
  },
];

export interface TopicSummary {
  slug: string;
  title: string;
  kind: "discussao" | "pergunta" | "projeto" | "evento";
  area: string;
  author: string;
  garage: string;
  replies: number;
  views: number;
  solved?: boolean;
  pinned?: boolean;
  lastActivity: string;
}

export const KIND_LABEL: Record<TopicSummary["kind"], string> = {
  discussao: "Discussão",
  pergunta: "Pergunta técnica",
  projeto: "Projeto",
  evento: "Evento",
};

export const topics: TopicSummary[] = [
  {
    slug: "barulho-no-erad-do-xc60-t8-2019-1042",
    title: "Barulho no ERAD do XC60 T8 2019: alguém já trocou o fluido?",
    kind: "pergunta",
    area: "Híbridos (T8)",
    author: "marina.c",
    garage: "XC60 T8 2019",
    replies: 23,
    views: 1840,
    solved: true,
    lastActivity: "há 2 h",
  },
  {
    slug: "primeira-viagem-longa-ex30-1038",
    title: "Primeira viagem longa com o EX30: São Paulo a Florianópolis",
    kind: "discussao",
    area: "EX30",
    author: "joao_eletrico",
    garage: "EX30 2025",
    replies: 41,
    views: 2650,
    lastActivity: "há 5 h",
  },
  {
    slug: "restauracao-240-gl-1989-0871",
    title: "Diário de projeto: restauração de um 240 GL 1989",
    kind: "projeto",
    area: "Diários de projeto",
    author: "seu.ademir",
    garage: "240 GL 1989",
    replies: 112,
    views: 9310,
    lastActivity: "ontem",
  },
  {
    slug: "s60-t5-2012-trancos-cambio-1031",
    title: "S60 T5 2012 dando trancos na troca de marcha",
    kind: "pergunta",
    area: "Câmbio e tração",
    author: "rodrigo.s60",
    garage: "S60 T5 2012",
    replies: 9,
    views: 520,
    lastActivity: "ontem",
  },
  {
    slug: "encontro-curitiba-14-12-1036",
    title: "Encontro Volvo em Curitiba, 14/12",
    kind: "evento",
    area: "Encontros e eventos",
    author: "clube.pr",
    garage: "XC90 T6 2017",
    replies: 17,
    views: 980,
    pinned: true,
    lastActivity: "ontem",
  },
];

export interface Post {
  id: string;
  author: string;
  name: string;
  garage: string;
  reputation: number;
  joined: string;
  when: string;
  body: string[];
  likes: number;
  useful: number;
  solution?: boolean;
  quote?: { author: string; text: string };
}

export const thread = {
  ...topics[0],
  category: { name: "Híbridos (T8)", slug: "hibridos-t8", group: "Técnico por motor e plataforma" },
  created: "26/11/2026",
  vehicle: { model: "XC60", generation: "2ª geração", year: "2019", engine: "T8", km: "92.000 km" },
  linkedArticle: {
    title: "Quando trocar o fluido do ERAD nos Volvo T8",
    href: "/guias/erad-t8-quando-trocar-o-fluido",
  },
  posts: [
    {
      id: "p1",
      author: "marina.c",
      name: "Marina C.",
      garage: "XC60 T8 Inscription 2019",
      reputation: 312,
      joined: "03/2025",
      when: "26/11/2026 às 09:14",
      body: [
        "Pessoal, de uns dias para cá apareceu um zumbido vindo da traseira quando o carro anda só no modo elétrico, entre 30 e 50 km/h. Some quando o motor a gasolina entra.",
        "O carro está com 92 mil km e nunca trocou o fluido do ERAD. Alguém já passou por isso? Vale fazer a troca preventiva antes de pensar em coisa pior?",
      ],
      likes: 4,
      useful: 2,
    },
    {
      id: "p2",
      author: "tecnico.ricardo",
      name: "Ricardo",
      garage: "XC90 T8 2018",
      reputation: 1290,
      joined: "01/2025",
      when: "26/11/2026 às 11:02",
      body: [
        "Passei exatamente por isso no meu XC90. Fiz a troca do fluido numa oficina especializada e o zumbido diminuiu bastante na mesma semana.",
        "Antes de tudo, peça para verificarem se há atualização de software pendente e se existe boletim técnico para o seu chassi. Leve o histórico de revisões.",
      ],
      likes: 12,
      useful: 30,
      solution: true,
    },
    {
      id: "p3",
      author: "joao_eletrico",
      name: "João",
      garage: "EX30 2025",
      reputation: 88,
      joined: "08/2025",
      when: "26/11/2026 às 14:40",
      quote: {
        author: "tecnico.ricardo",
        text: "peça para verificarem se há atualização de software pendente",
      },
      body: [
        "Isso! No meu caso, uma atualização resolveu um ruído parecido. Vale começar pelo mais simples.",
      ],
      likes: 3,
      useful: 5,
    },
    {
      id: "p4",
      author: "marina.c",
      name: "Marina C.",
      garage: "XC60 T8 Inscription 2019",
      reputation: 312,
      joined: "03/2025",
      when: "28/11/2026 às 08:30",
      body: [
        "Atualizando: fiz a troca do fluido e a atualização de software. O zumbido sumiu. Marquei a resposta do Ricardo como solução. Obrigada, pessoal!",
      ],
      likes: 9,
      useful: 6,
    },
  ] satisfies Post[],
};
