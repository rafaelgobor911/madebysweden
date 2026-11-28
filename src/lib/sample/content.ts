/**
 * Phase 1 sample content (fictitious, except the Hexagon press release of 26/11/2026).
 * Replaced by the database in Phase 2. Technical text here is deliberately generic:
 * no service intervals, specs or prices are claimed as fact.
 */

export const CATEGORIES = [
  { slug: "lancamentos", name: "Lançamentos" },
  { slug: "eletricos-e-hibridos", name: "Elétricos e Híbridos" },
  { slug: "mercado-brasil", name: "Mercado Brasil" },
  { slug: "tecnologia-e-seguranca", name: "Tecnologia e Segurança" },
  { slug: "classicos", name: "Clássicos" },
  { slug: "manutencao-e-guias", name: "Manutenção e Guias" },
  { slug: "comunidade-e-eventos", name: "Comunidade e Eventos" },
] as const;

export type StoryType = "noticia" | "materia" | "guia";

export const TYPE_LABEL: Record<StoryType, string> = {
  noticia: "Notícia",
  materia: "Matéria",
  guia: "Guia",
};

export interface Story {
  slug: string;
  type: StoryType;
  title: string;
  dek?: string;
  category: string;
  date: string;
  author: string;
  /** Model name shown where the photo goes, until real photos exist. */
  plate: string;
  models?: string[];
  pressRelease?: boolean;
}

export type Block =
  | { kind: "p"; text: string }
  | { kind: "h2"; id: string; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "quote"; text: string; cite?: string };

export interface Article extends Story {
  readMinutes: number;
  photoCaption: string;
  /** Press photos: "Foto: Volvo Cars / divulgação" + link to the original (plan, section 3). */
  credit?: string;
  source?: { label: string; url: string };
  body: Block[];
  appliesTo?: { models: string; years: string; engines: string };
  reviewedAt?: string;
  forumTopic: { title: string; href: string; replies: number };
}

export const stories: Story[] = [
  {
    slug: "volvo-cars-treina-robos-humanoides-hexagon-ghent",
    type: "noticia",
    title: "Volvo Cars treina robôs humanoides da Hexagon na fábrica de Ghent",
    dek: "Os robôs AEON aprendem tarefas reais ao lado dos funcionários antes de um piloto na fábrica em 2027.",
    category: "Tecnologia e Segurança",
    date: "26/11/2026",
    author: "Redação",
    plate: "Ghent",
    pressRelease: true,
  },
  {
    slug: "encontros-volvo-de-dezembro",
    type: "noticia",
    title: "Encontros Volvo de dezembro: a agenda da comunidade",
    category: "Comunidade e Eventos",
    date: "25/11/2026",
    author: "Rafa",
    plate: "240",
  },
  {
    slug: "recall-como-consultar",
    type: "noticia",
    title: "Recall: como consultar se o seu Volvo tem chamado em aberto",
    category: "Manutenção e Guias",
    date: "24/11/2026",
    author: "Redação",
    plate: "XC40",
  },
  {
    slug: "ex30-donos-primeira-viagem",
    type: "noticia",
    title: "Donos de EX30 contam como foi a primeira viagem longa",
    category: "Elétricos e Híbridos",
    date: "23/11/2026",
    author: "Redação",
    plate: "EX30",
  },
  {
    slug: "xc60-t8-usado-o-que-observar",
    type: "materia",
    title: "XC60 T8 usado: o que observar antes de comprar",
    dek: "Bateria, ERAD, histórico de revisões e o que perguntar ao vendedor.",
    category: "Mercado Brasil",
    date: "22/11/2026",
    author: "Rafa",
    plate: "XC60",
    models: ["XC60"],
  },
  {
    slug: "pilot-assist-na-pratica",
    type: "materia",
    title: "Pilot Assist na prática: onde ajuda e onde não substitui você",
    dek: "Um mês de estrada com o assistente de condução semiautônoma.",
    category: "Tecnologia e Segurança",
    date: "19/11/2026",
    author: "Rafa",
    plate: "XC90",
    models: ["XC90", "XC60"],
  },
  {
    slug: "o-240-de-tres-geracoes",
    type: "materia",
    title: "O 240 que atravessou três gerações de uma família",
    dek: "De Porto Alegre a Belém, centenas de milhares de quilômetros e nenhuma vontade de vender.",
    category: "Clássicos",
    date: "15/11/2026",
    author: "Rafa",
    plate: "240",
    models: ["240"],
  },
  {
    slug: "erad-t8-quando-trocar-o-fluido",
    type: "guia",
    title: "Quando trocar o fluido do ERAD nos Volvo T8",
    dek: "O que é o ERAD, por que o fluido dele pede atenção e como saber se o seu carro está no prazo.",
    category: "Manutenção e Guias",
    date: "27/11/2026",
    author: "Rafa",
    plate: "XC60 T8",
    models: ["XC60", "XC90", "S60", "V60"],
  },
];

export const storyHref = (s: Story) =>
  `/${s.type === "noticia" ? "noticias" : s.type === "materia" ? "materias" : "guias"}/${s.slug}`;

export const featured = stories.find((s) => s.type === "guia")!;
export const news = stories.filter((s) => s.type === "noticia");
export const features = stories.filter((s) => s.type === "materia");

const articles: Record<string, Omit<Article, keyof Story>> = {
  "volvo-cars-treina-robos-humanoides-hexagon-ghent": {
    readMinutes: 3,
    photoCaption: "Robô AEON em treinamento na fábrica de Ghent, na Bélgica.",
    credit: "Foto: Volvo Cars / divulgação.",
    source: {
      label: "Press release original (em inglês), Volvo Cars Global, 26/11/2026",
      url: "https://news.cision.com/volvo-cars-global/r/volvo-cars-trains-hexagon-robotics--humanoids-for-manufacturing,c4429415",
    },
    body: [
      {
        kind: "p",
        text: "A Volvo Cars levou robôs humanoides AEON para a fábrica de Ghent, na Bélgica. Lá, eles estão sendo treinados e validados em tarefas industriais reais, com o objetivo de ajudar os funcionários em trabalhos repetitivos e ergonomicamente difíceis.",
      },
      {
        kind: "p",
        text: "Ghent é a primeira fábrica da marca a testar robôs humanoides. O treinamento é feito pela equipe da própria Volvo Cars, junto com a divisão de robótica do grupo sueco Hexagon, usando aprendizado por imitação: o robô aprende a tarefa copiando como ela é feita. A primeira tarefa é encaixar componentes em dois gabaritos, com alta precisão.",
      },
      { kind: "h2", id: "por-que", text: "Por que a forma humana" },
      {
        kind: "p",
        text: "Braços robóticos fixos já são comuns na produção de carros, mas algumas tarefas pedem uma flexibilidade que eles não oferecem. Segundo a Volvo Cars, o formato humanoide permite que o AEON se encaixe na linha como ela é hoje, ao lado das equipes e da automação existente.",
      },
      {
        kind: "quote",
        text: "Nosso objetivo é que os robôs humanoides assumam algumas das tarefas fisicamente mais exigentes e ajudem a tornar o trabalho mais ergonômico para o nosso pessoal.",
        cite: "Magnus Nilsson, diretor de manufatura da Volvo Cars",
      },
      {
        kind: "p",
        text: "O robô tem 1,65 m de altura e 60 kg. Em vez de pés, anda sobre rodas, chega a 2,4 m/s e carrega até 10 kg. Um piloto na fábrica está previsto para o primeiro semestre de 2027, e a ideia é usar os robôs na produção a partir de meados de 2027.",
      },
    ],
    forumTopic: {
      title: "Robôs humanoides na fábrica: o que vocês acham?",
      href: "/forum",
      replies: 7,
    },
  },
  "xc60-t8-usado-o-que-observar": {
    readMinutes: 7,
    photoCaption: "XC60 T8 da segunda geração. Foto ilustrativa.",
    body: [
      {
        kind: "p",
        text: "O XC60 T8 junta um motor a gasolina de quatro cilindros a um motor elétrico no eixo traseiro e uma bateria que carrega na tomada. É um conjunto mais complexo do que o de um XC60 só a combustão, e um usado bem escolhido depende de olhar para os pontos certos.",
      },
      { kind: "h2", id: "historico", text: "Comece pelo histórico" },
      {
        kind: "p",
        text: "Peça as notas das revisões e confira se elas foram feitas no prazo do manual. Num híbrido, o histórico mostra também se as atualizações de software foram aplicadas, o que costuma resolver avisos e comportamentos estranhos.",
      },
      { kind: "h2", id: "bateria", text: "Bateria e autonomia elétrica" },
      {
        kind: "p",
        text: "A autonomia elétrica cai com o tempo, como em qualquer bateria. Carregue o carro por completo antes do test drive e veja quantos quilômetros o painel promete. Compare com o que outros donos relatam no fórum para o mesmo ano.",
      },
      { kind: "h2", id: "erad", text: "O ERAD" },
      {
        kind: "p",
        text: "O ERAD é o módulo que leva o motor elétrico às rodas traseiras. Ruídos nele são um dos assuntos mais discutidos entre donos de T8. Pergunte se o fluido já foi trocado e quando.",
      },
      {
        kind: "quote",
        text: "Comprei o meu com o histórico completo e, mesmo assim, levei a uma oficina especializada antes de fechar. Valeu cada real.",
        cite: "marina.c, no fórum",
      },
      { kind: "h2", id: "perguntas", text: "O que perguntar ao vendedor" },
      {
        kind: "ul",
        items: [
          "Onde as revisões foram feitas e se há notas",
          "Se o carro carregava em casa ou só em eletropostos",
          "Se houve troca do fluido do ERAD ou de algum componente híbrido",
          "Se o carro tem recall em aberto",
        ],
      },
    ],
    forumTopic: {
      title: "Discussão: XC60 T8 usado, o que observar",
      href: "/forum/t/barulho-no-erad-do-xc60-t8-2019-1042",
      replies: 18,
    },
  },
  "erad-t8-quando-trocar-o-fluido": {
    readMinutes: 6,
    photoCaption: "Eixo traseiro de um Volvo T8. Foto ilustrativa.",
    appliesTo: {
      models: "XC60, XC90, S60 e V60 com motor T8",
      years: "Anos-modelo a confirmar na revisão do guia",
      engines: "T8 (híbrido plug-in)",
    },
    reviewedAt: "27/11/2026",
    body: [
      {
        kind: "p",
        text: "Este é um guia de exemplo para mostrar o formato: sumário, aplicabilidade e data da última revisão. O texto definitivo será escrito e revisado pelo Rafa.",
      },
      { kind: "h2", id: "o-que-e", text: "O que é o ERAD" },
      {
        kind: "p",
        text: "ERAD é a sigla em inglês para o módulo de tração elétrica do eixo traseiro. Nos Volvo T8, ele recebe a força do motor elétrico e a entrega às rodas de trás, enquanto o motor a gasolina cuida das dianteiras.",
      },
      { kind: "h2", id: "fluido", text: "Por que o fluido pede atenção" },
      {
        kind: "p",
        text: "Como qualquer conjunto de engrenagens, o ERAD trabalha com um fluido que se desgasta. Donos e oficinas especializadas discutem com frequência quando trocá-lo de forma preventiva.",
      },
      { kind: "h2", id: "prazo", text: "Como saber se o seu carro está no prazo" },
      {
        kind: "ul",
        items: [
          "Confira o manual e as notas de revisão do seu carro",
          "Pergunte à concessionária se há boletim técnico para o seu chassi",
          "Compare com a experiência de outros donos no fórum",
        ],
      },
    ],
    forumTopic: {
      title: "Barulho no ERAD do XC60 T8 2019: alguém já trocou o fluido?",
      href: "/forum/t/barulho-no-erad-do-xc60-t8-2019-1042",
      replies: 23,
    },
  },
};

export function getArticle(type: StoryType, slug: string): Article | null {
  const story = stories.find((s) => s.slug === slug && s.type === type);
  const rest = articles[slug];
  return story && rest ? { ...story, ...rest } : null;
}

export const articleSlugs = (type: StoryType) =>
  stories.filter((s) => s.type === type && articles[s.slug]).map((s) => ({ slug: s.slug }));
