/** Phase 1 sample profile, parts listing, BMV cars and model hub (fictitious except taxonomy). */

export interface GarageCar {
  model: string;
  version: string;
  year: string;
  color: string;
  km?: string;
  status: "tenho" | "tive";
  primary?: boolean;
}

export const profile = {
  handle: "marina.c",
  name: "Marina C.",
  city: "Campinas/SP",
  joined: "03/2025",
  reputation: 312,
  solutions: 4,
  bio: "Engenheira, dona de Volvo desde 2015. Gosto de viajar de carro e de entender como as coisas funcionam.",
  garage: [
    {
      model: "XC60",
      version: "T8 Inscription",
      year: "2019",
      color: "Cinza Thunder",
      km: "92.000 km",
      status: "tenho",
      primary: true,
    },
    { model: "V40", version: "T4 Dynamic", year: "2015", color: "Branco Cristal", status: "tive" },
  ] satisfies GarageCar[],
  recent: [
    {
      title: "Barulho no ERAD do XC60 T8 2019: alguém já trocou o fluido?",
      href: "/forum/t/barulho-no-erad-do-xc60-t8-2019-1042",
      when: "26/11/2026",
      kind: "Tópico",
    },
    {
      title: "Re: Melhor carregador de parede para o T8",
      href: "/forum",
      when: "20/11/2026",
      kind: "Resposta",
    },
    {
      title: "Re: Primeira viagem longa com o EX30",
      href: "/forum/t/primeira-viagem-longa-ex30-1038",
      when: "18/11/2026",
      kind: "Resposta",
    },
  ],
};

export const part = {
  slug: "rodas-19-originais-xc60-2-geracao-2207",
  title: 'Rodas 19" originais com pneus, XC60 2ª geração',
  category: "Rodas e pneus",
  condition: "Usada",
  price: "R$ 6.500",
  negotiable: false,
  place: "Curitiba/PR",
  compatible: [{ model: "XC60", years: "2018 a 2025" }],
  partNumber: null as string | null,
  status: "ativo" as const,
  postedAt: "20/11/2026",
  expiresIn: "52 dias",
  seller: {
    handle: "rodrigo.s60",
    name: "Rodrigo",
    reputation: 240,
    joined: "05/2025",
    garage: "S60 T5 2012",
  },
  description: [
    "Jogo com quatro rodas originais, tiradas do carro na troca por rodas de inverno. Pneus com cerca de metade da vida útil.",
    "Sem empenos nem trincas. Pequenos riscos de meio-fio em uma delas (está nas fotos). Retirada em Curitiba ou envio por conta do comprador.",
  ],
};

export const parts = [
  part,
  {
    ...part,
    slug: "lanterna-traseira-s60-2012-2190",
    title: "Lanterna traseira esquerda, S60 2011–2013",
    category: "Iluminação",
    condition: "Usada",
    price: "R$ 450",
    place: "São Paulo/SP",
    compatible: [{ model: "S60", years: "2011 a 2013" }],
  },
  {
    ...part,
    slug: "tapetes-borracha-ex30-2201",
    title: "Tapetes de borracha originais, EX30",
    category: "Acessórios",
    condition: "Nova",
    price: "A combinar",
    negotiable: true,
    place: "Porto Alegre/RS",
    compatible: [{ model: "EX30", years: "2024 a 2026" }],
  },
];

export const cars = [
  {
    title: "Volvo XC60 T8 Inscription",
    year: "2020",
    km: "61.000 km",
    price: "R$ 219.900",
    place: "Campinas/SP",
    plate: "XC60",
  },
  {
    title: "Volvo XC40 T4 Momentum",
    year: "2021",
    km: "38.000 km",
    price: "R$ 164.900",
    place: "Curitiba/PR",
    plate: "XC40",
  },
  {
    title: "Volvo V40 T4 Dynamic",
    year: "2017",
    km: "74.000 km",
    price: "R$ 89.900",
    place: "Belo Horizonte/MG",
    plate: "V40",
  },
];

/** Model hub: generations and engines come from Buy My Volvo's taxonomy (src/lib/taxonomy/data.ts). */
export const models = {
  xc60: {
    id: "xc60",
    name: "XC60",
    body: "SUV",
    intro:
      "O SUV médio da Volvo. Aqui ficam as notícias, as discussões dos donos e os carros à venda no Buy My Volvo.",
    generations: [
      { name: "1ª geração", years: "2009 a 2017", platform: "P3" },
      { name: "2ª geração", years: "desde 2018", platform: "SPA" },
    ],
    engines: [
      { name: "T5", fuel: "Gasolina" },
      { name: "T6", fuel: "Gasolina" },
      { name: "D5", fuel: "Diesel (2015 a 2020)" },
      { name: "T8", fuel: "Híbrido plug-in" },
    ],
    forumCategories: ["XC60 1ª geração (2009–2017)", "XC60 (desde 2018)"],
  },
} as const;
