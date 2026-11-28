/**
 * Post body: TipTap (ProseMirror) JSON, the source of truth (D-15). Rendering only
 * knows the node types below, so no raw HTML ever reaches the page.
 */

export interface Mark {
  type: "bold" | "italic" | "link" | "code" | "strike";
  attrs?: { href?: string };
}

export interface BodyNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: BodyNode[];
  marks?: Mark[];
  text?: string;
}

export interface BodyDoc {
  type: "doc";
  content: BodyNode[];
}

export const emptyDoc = (): BodyDoc => ({ type: "doc", content: [] });

/** Plain text of a node tree (search index, excerpts, reading time). */
export function nodeText(node: BodyNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  const inner = (node.content ?? []).map(nodeText).join(node.type === "doc" ? "\n\n" : "");
  // Paragraphs and headings end a line; lists and quotes are made of them.
  return node.type === "paragraph" || node.type === "heading" ? `${inner}\n` : inner;
}

export function bodyToText(doc: BodyDoc): string {
  return nodeText(doc)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function readingMinutes(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** Slug for headings and URLs: lowercase, no accents, hyphens. */
export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Level-2 headings with stable ids, for the guide's table of contents. */
export function headings(doc: BodyDoc): { id: string; text: string }[] {
  const seen = new Map<string, number>();
  return doc.content
    .filter((n) => n.type === "heading" && (n.attrs?.level ?? 2) === 2)
    .map((n) => {
      const text = nodeText(n).trim();
      const base = slugify(text) || "secao";
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      return { id: count ? `${base}-${count + 1}` : base, text };
    });
}

/** Builders used by seeds and tests. */
export const b = {
  doc: (...content: BodyNode[]): BodyDoc => ({ type: "doc", content }),
  p: (text: string): BodyNode => ({
    type: "paragraph",
    content: text ? [{ type: "text", text }] : [],
  }),
  h2: (text: string): BodyNode => ({
    type: "heading",
    attrs: { level: 2 },
    content: [{ type: "text", text }],
  }),
  ul: (items: string[]): BodyNode => ({
    type: "bulletList",
    content: items.map((t) => ({ type: "listItem", content: [b.p(t)] })),
  }),
  quote: (text: string, cite?: string): BodyNode => ({
    type: "blockquote",
    content: cite ? [b.p(text), b.p(cite)] : [b.p(text)],
  }),
};
