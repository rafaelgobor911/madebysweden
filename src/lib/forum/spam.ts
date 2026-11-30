/**
 * Anti-spam checks of the forum and the sign-up (plan 4.6): blocked terms
 * (review or block), blocked link domains, disposable e-mails, and the
 * per-level link and image limits. The database lists are edited in the panel.
 */
import type postgres from "postgres";

import type { BodyDoc, BodyNode } from "@/lib/content/body";
import { DISPOSABLE_DOMAINS } from "@/lib/members/disposable-domains";

import { type Permissions, UNLOCKS } from "./levels";

type Sql = postgres.Sql | postgres.TransactionSql;

export interface BlockedTerm {
  term: string;
  action: "review" | "block";
}

/** Lowercase, no accents, single spaces. */
export const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ");

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The strongest term found: a "block" term wins over a "review" one. */
export function matchTerms(text: string, terms: readonly BlockedTerm[]): BlockedTerm | null {
  const haystack = normalize(text);
  let found: BlockedTerm | null = null;
  for (const t of terms) {
    const needle = normalize(t.term).trim();
    if (!needle) continue;
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(needle)}($|[^\\p{L}\\p{N}])`, "u");
    if (re.test(haystack)) {
      if (t.action === "block") return t;
      found ??= t;
    }
  }
  return found;
}

const URL_IN_TEXT = /\bhttps?:\/\/[^\s<>"]+|\bwww\.[^\s<>"]+/gi;

/** Every link of a text: link marks and addresses typed as plain text. */
export function extractLinks(doc: BodyDoc): string[] {
  const out: string[] = [];
  const walk = (n: BodyNode) => {
    if (n.type === "text") {
      const href = n.marks?.find((m) => m.type === "link")?.attrs?.href;
      if (typeof href === "string") out.push(href);
      for (const m of (n.text ?? "").matchAll(URL_IN_TEXT)) out.push(m[0]);
    }
    n.content?.forEach(walk);
  };
  doc.content.forEach(walk);
  return out;
}

/** Host of an absolute link (null for this site's own paths). */
export function linkHost(href: string): string | null {
  if (href.startsWith("/") && !href.startsWith("//")) return null;
  try {
    return new URL(href.startsWith("www.") ? `https://${href}` : href).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** Links that are always allowed: this site and Buy My Volvo. */
const OWN_HOSTS = ["madebysweden.com.br", "buymyvolvo.com.br"];

export const sameOrSubdomain = (host: string, domain: string) =>
  host === domain || host.endsWith(`.${domain}`);

export const isOwnHost = (host: string, extra: readonly string[] = []) =>
  [...OWN_HOSTS, ...extra].some((d) => sameOrSubdomain(host, d));

export interface ContentVerdict {
  /** refuse with this message */
  refuse?: string;
  /** publish only after the team looks at it */
  review?: boolean;
}

/**
 * Checks a member's text against the lists and the member's permissions.
 * `siteHosts` lists this deployment's own hosts (staging, preview).
 */
export function judgeContent(
  input: { text: string; title?: string; doc: BodyDoc; images: number },
  lists: { terms: readonly BlockedTerm[]; domains: readonly string[] },
  permissions: Permissions,
  siteHosts: readonly string[] = [],
): ContentVerdict {
  const term = matchTerms(`${input.title ?? ""}\n${input.text}`, lists.terms);
  if (term?.action === "block") {
    return { refuse: "O texto tem um termo que não é permitido no fórum. Revise e tente de novo." };
  }
  const hosts = extractLinks(input.doc)
    .map(linkHost)
    .filter((h): h is string => h !== null);
  if (hosts.some((h) => lists.domains.some((d) => sameOrSubdomain(h, d)))) {
    return { refuse: "O texto tem um link para um site bloqueado no fórum." };
  }
  if (!permissions.links && hosts.some((h) => !isOwnHost(h, siteHosts))) {
    return {
      refuse: `Links para outros sites são liberados a partir do nível ${UNLOCKS.links.name}. Por enquanto, descreva o endereço sem o link.`,
    };
  }
  if (input.images > permissions.maxImages) {
    return {
      refuse: `No seu nível, cada post pode ter até ${permissions.maxImages} imagens.`,
    };
  }
  return term ? { review: true } : {};
}

export async function spamLists(sql: Sql) {
  const [terms, domains] = await Promise.all([
    sql<BlockedTerm[]>`select term, action from mbs.blocked_terms`,
    sql<{ domain: string }[]>`select domain from mbs.blocked_domains`,
  ]);
  return { terms, domains: domains.map((d) => d.domain) };
}

export const emailDomain = (email: string) => email.trim().toLowerCase().split("@").pop() ?? "";

/** Disposable providers (community list) and domains blocked in the panel. */
export async function isBlockedEmail(sql: Sql, email: string): Promise<boolean> {
  const domain = emailDomain(email);
  if (!domain) return true;
  const parts = domain.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    if (DISPOSABLE_DOMAINS.has(parts.slice(i).join("."))) return true;
  }
  const [row] = await sql`
    select 1 from mbs.blocked_domains
    where ${domain} = domain or ${domain} like '%.' || domain limit 1`;
  return Boolean(row);
}
