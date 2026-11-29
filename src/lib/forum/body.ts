/**
 * Text of forum topics and replies: the same TipTap JSON as the site posts
 * (D-15), but members write it, so the server rebuilds it from a short list of
 * blocks and marks before saving (D-83). Nothing else survives: no headings,
 * embeds, raw HTML or unknown attributes.
 */
import { type BodyDoc, type BodyNode, bodyToText, type Mark } from "@/lib/content/body";

export const FORUM_LIMITS = {
  /** characters of plain text in one post */
  chars: 20_000,
  images: 10,
  links: 20,
  depth: 6,
} as const;

export class ForumBodyError extends Error {}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** http(s) links and paths of this site; anything else (javascript:, data:, //host) is dropped. */
export function forumHref(href: unknown): string | null {
  if (typeof href !== "string" || href.length > 2000) return null;
  const value = href.trim();
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

const INLINE_MARKS = new Set(["bold", "italic", "strike", "code"]);

function cleanMarks(marks: unknown, counter: { links: number }): Mark[] | undefined {
  if (!Array.isArray(marks)) return undefined;
  const out: Mark[] = [];
  const seen = new Set<string>();
  for (const m of marks as { type?: unknown; attrs?: { href?: unknown } }[]) {
    if (typeof m?.type !== "string" || seen.has(m.type)) continue;
    if (INLINE_MARKS.has(m.type)) {
      out.push({ type: m.type as Mark["type"] });
      seen.add(m.type);
    } else if (m.type === "link") {
      const href = forumHref(m.attrs?.href);
      if (!href) continue;
      counter.links++;
      out.push({ type: "link", attrs: { href } });
      seen.add("link");
    }
  }
  return out.length ? out : undefined;
}

type Ctx = {
  links: number;
  images: string[];
  allowedImages: (id: string) => boolean;
};

/** Children allowed in each block. */
const CHILDREN: Record<string, Set<string>> = {
  doc: new Set(["paragraph", "bulletList", "orderedList", "blockquote", "image"]),
  blockquote: new Set(["paragraph", "bulletList", "orderedList"]),
  bulletList: new Set(["listItem"]),
  orderedList: new Set(["listItem"]),
  listItem: new Set(["paragraph", "bulletList", "orderedList"]),
  paragraph: new Set(["text", "hardBreak"]),
};

function cleanNode(node: unknown, parent: string, depth: number, ctx: Ctx): BodyNode | null {
  if (!node || typeof node !== "object") return null;
  const n = node as BodyNode;
  if (typeof n.type !== "string" || !CHILDREN[parent]?.has(n.type)) return null;
  if (depth > FORUM_LIMITS.depth) throw new ForumBodyError("O texto tem listas aninhadas demais.");

  switch (n.type) {
    case "text": {
      const text =
        typeof n.text === "string" ? n.text.replace(/[\u0000-\u0008\u000b-\u001f]/g, "") : "";
      if (!text) return null;
      const marks = cleanMarks(n.marks, ctx);
      return marks ? { type: "text", text, marks } : { type: "text", text };
    }
    case "hardBreak":
      return { type: "hardBreak" };
    case "image": {
      const id = n.attrs?.mediaId;
      if (typeof id !== "string" || !UUID_RE.test(id) || !ctx.allowedImages(id)) return null;
      ctx.images.push(id);
      const alt = typeof n.attrs?.alt === "string" ? n.attrs.alt.trim().slice(0, 200) : "";
      return { type: "image", attrs: { mediaId: id, alt } };
    }
    default: {
      const content = (Array.isArray(n.content) ? n.content : [])
        .map((c) => cleanNode(c, n.type, depth + 1, ctx))
        .filter((c): c is BodyNode => c !== null);
      if (n.type === "paragraph") return { type: "paragraph", content };
      // Empty lists, items and quotes would only leave blank space.
      if (!content.length) return null;
      if (n.type === "listItem" && content[0]?.type !== "paragraph") {
        content.unshift({ type: "paragraph", content: [] });
      }
      return { type: n.type, content };
    }
  }
}

/** Drops the empty paragraphs at the start and end (Enter pressed a few times). */
function trimEmpty(content: BodyNode[]): BodyNode[] {
  const empty = (n: BodyNode | undefined) => n?.type === "paragraph" && !n.content?.length;
  let start = 0;
  let end = content.length;
  while (start < end && empty(content[start])) start++;
  while (end > start && empty(content[end - 1])) end--;
  return content.slice(start, end);
}

export interface CleanBody {
  doc: BodyDoc;
  text: string;
  imageIds: string[];
}

/**
 * Rebuilds a member's text from the allowed blocks. `allowedImages` says which
 * photo ids may appear (the author's own forum photos, or those already there).
 */
export function sanitizeForumBody(
  input: unknown,
  allowedImages: (id: string) => boolean = () => true,
): CleanBody {
  const raw = typeof input === "string" ? safeParse(input) : input;
  if (!raw || typeof raw !== "object" || (raw as BodyNode).type !== "doc") {
    throw new ForumBodyError("Não foi possível ler o texto. Tente de novo.");
  }
  const ctx: Ctx = { links: 0, images: [], allowedImages };
  const content = trimEmpty(
    ((raw as BodyNode).content ?? [])
      .map((c) => cleanNode(c, "doc", 1, ctx))
      .filter((c): c is BodyNode => c !== null),
  );
  const doc: BodyDoc = { type: "doc", content };
  const text = bodyToText(doc);
  if (!text && !ctx.images.length)
    throw new ForumBodyError("Escreva alguma coisa antes de enviar.");
  if (text.length > FORUM_LIMITS.chars) {
    throw new ForumBodyError(
      `O texto passou de ${FORUM_LIMITS.chars.toLocaleString("pt-BR")} caracteres. Divida em mais de uma resposta.`,
    );
  }
  if (ctx.images.length > FORUM_LIMITS.images) {
    throw new ForumBodyError(`Use no máximo ${FORUM_LIMITS.images} imagens por post.`);
  }
  if (ctx.links > FORUM_LIMITS.links) {
    throw new ForumBodyError(`Use no máximo ${FORUM_LIMITS.links} links por post.`);
  }
  return { doc, text, imageIds: [...new Set(ctx.images)] };
}

function safeParse(value: string): unknown {
  if (value.length > 400_000) throw new ForumBodyError("O texto é grande demais.");
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

// --- Mentions -----------------------------------------------------------------------

/** "@handle" typed in the text (not inside a link or code). Handles as in rules.ts. */
const MENTION_RE = /(^|[^\p{L}\p{N}._@/-])@([a-z0-9][a-z0-9._-]{1,29})/gu;

const plainText = (n: BodyNode) => !n.marks?.some((m) => m.type === "link" || m.type === "code");

function walkText(doc: BodyDoc, fn: (node: BodyNode) => void) {
  const walk = (n: BodyNode) => {
    if (n.type === "text") fn(n);
    n.content?.forEach(walk);
  };
  doc.content.forEach(walk);
}

const trimHandle = (h: string) => h.replace(/[._-]+$/, "");

/** Handles mentioned in the text: new "@handle" words and links already made to /u/handle. */
export function mentionedHandles(doc: BodyDoc): string[] {
  const found = new Set<string>();
  walkText(doc, (n) => {
    const link = n.marks?.find((m) => m.type === "link")?.attrs?.href;
    const linked =
      typeof link === "string" ? link.match(/^\/u\/([a-z0-9][a-z0-9._-]{1,29})$/) : null;
    if (linked) {
      found.add(linked[1]!);
      return;
    }
    if (!plainText(n)) return;
    for (const m of (n.text ?? "").toLowerCase().matchAll(MENTION_RE)) {
      const handle = trimHandle(m[2]!);
      if (handle.length >= 2) found.add(handle);
    }
  });
  return [...found];
}

/** Turns "@handle" of existing members into links to their profile. */
export function linkMentions(doc: BodyDoc, existing: Set<string>): BodyDoc {
  if (!existing.size) return doc;
  const splitText = (node: BodyNode): BodyNode[] => {
    const text = node.text ?? "";
    const out: BodyNode[] = [];
    let last = 0;
    for (const m of text.matchAll(MENTION_RE)) {
      const handle = trimHandle(m[2]!.toLowerCase());
      if (!existing.has(handle)) continue;
      const at = m.index! + m[1]!.length;
      const end = at + 1 + handle.length;
      if (at > last) out.push({ ...node, text: text.slice(last, at) });
      out.push({
        type: "text",
        text: text.slice(at, end),
        marks: [...(node.marks ?? []), { type: "link", attrs: { href: `/u/${handle}` } }],
      });
      last = end;
    }
    if (!out.length) return [node];
    if (last < text.length) out.push({ ...node, text: text.slice(last) });
    return out;
  };
  const map = (n: BodyNode): BodyNode => {
    if (!n.content) return n;
    return {
      ...n,
      content: n.content.flatMap((c) =>
        c.type === "text" && plainText(c) ? splitText(c) : [map(c)],
      ),
    };
  };
  return { type: "doc", content: doc.content.map(map) };
}

/** Short plain-text excerpt (notifications, e-mails, quotes). */
export function excerpt(text: string, max = 160): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}
