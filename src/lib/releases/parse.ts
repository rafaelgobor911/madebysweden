/**
 * Reads a press release e-mail: who sent it, and the release inside (title,
 * text in blocks, original URL, images). Pure apart from MIME decoding; no
 * network, no database.
 *
 * Cision (Volvo Cars Global) e-mails carry the whole release in HTML: an <h1>
 * title, <p> paragraphs (a bold first line is a subheading), the public page on
 * news.cision.com and the images on mb.cision.com behind personal tracking
 * links. The pipeline never follows those links: it rebuilds the image address
 * on mb.cision.com (D-24). Other senders fall back to subject + plain text.
 */
import { simpleParser } from "mailparser";
import { type HTMLElement, parse as parseHtml } from "node-html-parser";

export interface ReleaseBlock {
  kind: "paragraph" | "heading";
  text: string;
}

export interface ReleaseImage {
  /** Original-size file on mb.cision.com (or the direct address the e-mail gave). */
  url: string;
  caption: string | null;
}

export interface InboundEmail {
  messageId: string;
  fromAddress: string;
  fromName: string | null;
  replyTo: string | null;
  subject: string;
  date: Date | null;
  html: string | null;
  text: string | null;
}

export interface ParsedRelease {
  title: string;
  releasedAt: Date | null;
  originalUrl: string | null;
  blocks: ReleaseBlock[];
  images: ReleaseImage[];
}

export interface SourceRule {
  id: string;
  fromPattern: string;
  subjectContains: string | null;
  active: boolean;
}

/** Zero-width and other invisible characters Cision sprinkles around titles. */
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF]/g;

export function clean(text: string): string {
  return text
    .replace(INVISIBLE, "")
    .replace(/[\u00A0\u202F\u2007\u2028\u2029\t\r\n ]+/g, " ")
    .trim();
}

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036F]/g, "")
    .toLowerCase();

export async function readEmail(raw: Buffer | string): Promise<InboundEmail> {
  const mail = await simpleParser(raw, { skipImageLinks: true, skipTextToHtml: true });
  const from = mail.from?.value[0];
  const replyTo = mail.replyTo?.value[0]?.address ?? null;
  const fromAddress = (from?.address ?? "").toLowerCase();
  return {
    // Without a Message-ID, sender + date + subject still identify the e-mail.
    messageId:
      mail.messageId?.trim() ||
      `<generated:${fromAddress}:${mail.date?.toISOString() ?? ""}:${mail.subject ?? ""}>`,
    fromAddress,
    fromName: from?.name ? clean(from.name) : null,
    replyTo: replyTo ? replyTo.toLowerCase() : null,
    subject: clean(mail.subject ?? ""),
    date: mail.date ?? null,
    html: typeof mail.html === "string" ? mail.html : null,
    text: mail.text ?? null,
  };
}

const addressMatches = (address: string | null, pattern: string) =>
  !!address && (pattern.startsWith("@") ? address.endsWith(pattern) : address === pattern);

/** The active source this e-mail belongs to, or null (the e-mail is ignored). */
export function matchSource<T extends SourceRule>(email: InboundEmail, sources: T[]): T | null {
  for (const source of sources) {
    if (!source.active) continue;
    const pattern = source.fromPattern.trim().toLowerCase();
    if (!addressMatches(email.fromAddress, pattern) && !addressMatches(email.replyTo, pattern)) {
      continue;
    }
    if (source.subjectContains && !fold(email.subject).includes(fold(source.subjectContains))) {
      continue;
    }
    return source;
  }
  return null;
}

/** Paragraphs from here on are the press office's boilerplate, not the release. */
const BOILERPLATE =
  /^(read more on|contact:|contacts:|for more (company )?news|about volvo car|this release was sent by|media contact|press contact)/i;

/** "https://publish.ne.cision.com/l/<token>/mb.cision.com/Public/1/2/abc_800x800ar.jpg" → original file. */
export function cisionImageUrl(href: string): { key: string; url: string } | null {
  const match = href.match(/mb\.cision\.com\/(Public\/[^\s"'?#]+?\.(?:jpe?g|png|gif|webp))/i);
  if (!match || /\/logo\//i.test(match[1]!)) return null;
  const path = match[1]!;
  const file = path.split("/").pop()!;
  const stem = file.replace(/\.[a-z]+$/i, "");
  const key = stem.replace(/_(org|\d+x\d+ar?)$/i, "");
  const ext = file.slice(stem.length);
  const dir = path.slice(0, path.length - file.length);
  return { key, url: `https://mb.cision.com/${dir}${key}_org${ext}` };
}

function cisionImages(root: HTMLElement): ReleaseImage[] {
  const found = new Map<string, ReleaseImage>();
  const add = (href: string | undefined, caption: string | null) => {
    const image = href ? cisionImageUrl(href) : null;
    if (!image) return;
    const known = found.get(image.key);
    if (!known) found.set(image.key, { url: image.url, caption: caption || null });
    else if (!known.caption && caption) known.caption = caption;
  };
  for (const el of root.querySelectorAll("img, a")) {
    if (el.tagName === "IMG") add(el.getAttribute("src"), clean(el.getAttribute("alt") ?? ""));
    else add(el.getAttribute("href"), clean(el.getAttribute("title") ?? el.text));
  }
  return [...found.values()];
}

/** A <p> whose first line is all bold is a subheading followed by text. */
function blocksOfParagraph(p: HTMLElement): ReleaseBlock[] {
  const html = p.innerHTML;
  const br = html.search(/<br\s*\/?>/i);
  if (br > 0) {
    const head = parseHtml(html.slice(0, br));
    const headText = clean(head.text);
    const boldText = clean(
      head
        .querySelectorAll("strong, b")
        .map((b) => b.text)
        .join(" "),
    );
    if (headText && headText === boldText && headText.length <= 160) {
      const rest = clean(parseHtml(html.slice(br).replace(/<br\s*\/?>/gi, " ")).text);
      return [
        { kind: "heading", text: headText },
        ...(rest ? [{ kind: "paragraph" as const, text: rest }] : []),
      ];
    }
  }
  const text = clean(p.text);
  return text ? [{ kind: "paragraph", text }] : [];
}

function cisionRelease(email: InboundEmail): ParsedRelease | null {
  if (!email.html) return null;
  const root = parseHtml(email.html);
  const h1 = root.querySelector("h1");
  const title = h1 ? clean(h1.text) : "";
  if (!title) return null;

  const blocks: ReleaseBlock[] = [];
  for (const p of root.querySelectorAll("p")) {
    // Only the paragraphs after the title.
    if (h1 && p.range[0] < h1.range[1]) continue;
    const text = clean(p.text);
    if (BOILERPLATE.test(text)) break;
    blocks.push(...blocksOfParagraph(p));
  }

  const link = root
    .querySelectorAll("a")
    .map((a) => a.getAttribute("href") ?? "")
    .find((href) => /^https:\/\/news\.cision\.com\//i.test(href));

  return {
    title,
    releasedAt: email.date,
    originalUrl: link ? link.replace(/[?#].*$/, "") : null,
    blocks,
    images: cisionImages(root),
  };
}

/** Subject without "Fwd:"/"Enc:" prefixes. */
const subjectTitle = (subject: string) =>
  clean(subject.replace(/^((fwd?|enc|res|re|tr)\s*:\s*)+/i, ""));

function plainRelease(email: InboundEmail): ParsedRelease | null {
  const title = subjectTitle(email.subject);
  const text = email.text ?? "";
  const blocks: ReleaseBlock[] = [];
  for (const chunk of text.split(/\n\s*\n/)) {
    const para = clean(chunk.replace(/\[\*\]/g, ""));
    if (!para) continue;
    if (BOILERPLATE.test(para)) break;
    blocks.push({ kind: "paragraph", text: para });
  }
  if (!title || blocks.length === 0) return null;
  const link = text.match(/https:\/\/news\.cision\.com\/[^\s>)\]]+/i)?.[0] ?? null;
  return { title, releasedAt: email.date, originalUrl: link, blocks, images: [] };
}

/** The release in an e-mail from a known source, or null when there is nothing to translate. */
export function extractRelease(email: InboundEmail): ParsedRelease | null {
  const release = cisionRelease(email) ?? plainRelease(email);
  if (!release) return null;
  // The first paragraph sometimes repeats the title (plain-text version).
  if (release.blocks[0] && clean(release.blocks[0].text) === release.title) release.blocks.shift();
  return release.blocks.length ? release : null;
}
