/** Addresses of the forum (no I/O: shared by pages, jobs and the seed). */

/** /forum/t/<slug>-<number>: the number is what counts, so renaming never breaks a link (D-10). */
export const topicPath = (t: { slug: string; number: number }) =>
  `/forum/t/${t.slug ? `${t.slug}-` : ""}${t.number}`;

/** "barulho-no-erad-1042" → 1042 */
export function topicNumber(param: string): number | null {
  let value = param;
  try {
    value = decodeURIComponent(param);
  } catch {
    // a malformed escape: read it as it is
  }
  const m = value.match(/(?:^|-)(\d{1,9})$/);
  return m ? Number(m[1]) : null;
}

const ARTICLE_PATH: Record<string, string> = {
  news: "noticias",
  feature: "materias",
  guide: "guias",
};

/** Public address of a site post (same rule as content/queries pathFor). */
export const articlePath = (p: { type: string; slug: string }) =>
  p.type === "page" ? `/${p.slug}` : `/${ARTICLE_PATH[p.type] ?? "noticias"}/${p.slug}`;
