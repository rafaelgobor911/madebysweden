import { publicEnv } from "@/lib/env/public";

export const site = {
  name: publicEnv.NEXT_PUBLIC_SITE_NAME,
  url: publicEnv.NEXT_PUBLIC_SITE_URL,
  description:
    "Portal independente de entusiastas Volvo no Brasil: notícias, matérias, guias técnicos e o fórum da comunidade.",
  locale: "pt-BR",
  timeZone: "America/Sao_Paulo",
  instagram: { handle: "madebysweden.br", url: "https://www.instagram.com/madebysweden.br/" },
  /** Mandatory independence notice, shown in the footer of every page. */
  independenceNotice:
    "O Made by Sweden é um site independente, feito por entusiastas, sem vínculo com a Volvo Car Corporation ou com a Volvo Car Brasil. Volvo e os nomes dos modelos são marcas dos seus titulares, citadas apenas de forma descritiva.",
} as const;

/** The ecosystem's global menu (same order on every site of the family). */
export const ecosystem = [
  { id: "mbs", label: "Made by Sweden", href: "/" },
  { id: "forum", label: "Fórum", href: "/forum" },
  { id: "bmv", label: "Buy My Volvo", href: publicEnv.NEXT_PUBLIC_BMV_URL },
] as const;

/** Main navigation of the portal. */
export const mainNav = [
  { label: "Notícias", href: "/noticias" },
  { label: "Matérias", href: "/materias" },
  { label: "Guias", href: "/guias" },
  { label: "Modelos", href: "/modelos" },
  { label: "Peças", href: "/pecas" },
] as const;

export const footerNav = [
  { label: "Sobre", href: "/sobre" },
  { label: "Contato", href: "/contato" },
  { label: "Regras do fórum", href: "/regras-do-forum" },
  { label: "Privacidade", href: "/privacidade" },
  { label: "Termos de uso", href: "/termos" },
  { label: "Cookies", href: "/cookies" },
  // The style guide shows fictitious examples: linked only on local and staging.
  ...(publicEnv.NEXT_PUBLIC_DEMO_MODE ? [{ label: "Guia de estilo", href: "/estilo" }] : []),
];

/** Buy My Volvo pages linked from MBS (model ids are shared, D-09). */
export const bmvLinks = {
  home: publicEnv.NEXT_PUBLIC_BMV_URL,
  model: (id: string) => `${publicEnv.NEXT_PUBLIC_BMV_URL}/volvo/${id}`,
  sell: `${publicEnv.NEXT_PUBLIC_BMV_URL}/anunciar`,
};

/** Absolute URL on this site (canonical links, sitemap, JSON-LD). */
export const absoluteUrl = (path: string) =>
  `${site.url}${path.startsWith("/") ? path : `/${path}`}`;
