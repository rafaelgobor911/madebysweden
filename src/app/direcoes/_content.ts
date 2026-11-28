/**
 * Sample content for the two Phase 1 visual directions (/direcoes).
 * Fictitious, except the press release (Volvo Cars Global, 26/11/2026,
 * fixtures/releases/). Listings and forum topics are examples, not real data.
 */

export interface Story {
  type: "Notícia" | "Matéria" | "Guia" | "Press release";
  title: string;
  dek?: string;
  category: string;
  date: string;
  /** Model shown in the photo placeholder. */
  plate: string;
  models?: string[];
}

export interface Topic {
  title: string;
  area: string;
  replies: number;
  solved?: boolean;
  author: string;
  /** The author's car, from their garage. */
  garage: string;
  lastActivity: string;
}

export interface Car {
  title: string;
  year: string;
  km: string;
  price: string;
  place: string;
  plate: string;
  line: string;
}

export const featured: Story = {
  type: "Guia",
  title: "Quando trocar o fluido do ERAD nos Volvo T8",
  dek: "O que é o ERAD, por que o fluido dele pede atenção e como saber se o seu carro está no prazo.",
  category: "Manutenção e Guias",
  date: "27/11/2026",
  plate: "XC60 T8",
  models: ["XC60", "XC90", "S60", "V60"],
};

export const news: Story[] = [
  {
    type: "Press release",
    title: "Volvo Cars treina robôs humanoides da Hexagon na fábrica de Ghent",
    category: "Tecnologia e Segurança",
    date: "26/11/2026",
    plate: "Ghent",
  },
  {
    type: "Notícia",
    title: "Encontros Volvo de dezembro: a agenda da comunidade",
    category: "Comunidade e Eventos",
    date: "25/11/2026",
    plate: "240",
  },
  {
    type: "Notícia",
    title: "Recall: como consultar se o seu Volvo tem chamado em aberto",
    category: "Manutenção e Guias",
    date: "24/11/2026",
    plate: "XC40",
  },
];

export const features: Story[] = [
  {
    type: "Matéria",
    title: "XC60 T8 usado: o que observar antes de comprar",
    dek: "Bateria, ERAD, histórico de revisões e o que perguntar ao vendedor.",
    category: "Mercado Brasil",
    date: "22/11/2026",
    plate: "XC60",
  },
  {
    type: "Matéria",
    title: "Pilot Assist na prática: onde ajuda e onde não substitui você",
    dek: "Um mês de estrada com o assistente de condução semiautônoma.",
    category: "Tecnologia e Segurança",
    date: "19/11/2026",
    plate: "XC90",
  },
  {
    type: "Matéria",
    title: "O 240 que atravessou três gerações de uma família",
    dek: "De Porto Alegre a Belém, 600 mil quilômetros e nenhuma vontade de vender.",
    category: "Clássicos",
    date: "15/11/2026",
    plate: "240",
  },
];

export const topics: Topic[] = [
  {
    title: "Barulho no ERAD do XC60 T8 2019: alguém já trocou o fluido?",
    area: "Híbridos (T8)",
    replies: 23,
    solved: true,
    author: "marina.c",
    garage: "XC60 T8 2019",
    lastActivity: "há 2 h",
  },
  {
    title: "Primeira viagem longa com o EX30: São Paulo a Florianópolis",
    area: "EX30",
    replies: 41,
    author: "joao_eletrico",
    garage: "EX30 2025",
    lastActivity: "há 5 h",
  },
  {
    title: "Diário de projeto: restauração de um 240 GL 1989",
    area: "Customização e projetos",
    replies: 112,
    author: "seu.ademir",
    garage: "240 GL 1989",
    lastActivity: "ontem",
  },
  {
    title: "S60 T5 2012 dando trancos na troca de marcha",
    area: "Câmbio e tração",
    replies: 9,
    author: "rodrigo.s60",
    garage: "S60 T5 2012",
    lastActivity: "ontem",
  },
];

export const cars: Car[] = [
  {
    title: "Volvo XC60 T8 Inscription",
    year: "2020",
    km: "61.000 km",
    price: "R$ 219.900",
    place: "Campinas/SP",
    plate: "XC60",
    line: "SUV · 2ª geração",
  },
  {
    title: "Volvo XC40 T4 Momentum",
    year: "2021",
    km: "38.000 km",
    price: "R$ 164.900",
    place: "Curitiba/PR",
    plate: "XC40",
    line: "SUV · 1ª geração",
  },
  {
    title: "Volvo V40 T4 Dynamic",
    year: "2017",
    km: "74.000 km",
    price: "R$ 89.900",
    place: "Belo Horizonte/MG",
    plate: "V40",
    line: "Hatch · 2ª geração",
  },
];

export const nav = [
  { label: "Notícias", href: "#noticias" },
  { label: "Matérias", href: "#materias" },
  { label: "Guias", href: "#guias" },
  { label: "Modelos", href: "#modelos" },
  { label: "Fórum", href: "#forum" },
] as const;
