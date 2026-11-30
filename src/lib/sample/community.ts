/** Phase 1 sample BMV cars and model hub (fictitious except taxonomy). */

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
