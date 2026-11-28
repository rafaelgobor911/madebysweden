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

/** Absolute URL on this site (canonical links, sitemap, JSON-LD). */
export const absoluteUrl = (path: string) =>
  `${site.url}${path.startsWith("/") ? path : `/${path}`}`;
