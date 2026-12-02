/**
 * Press releases kept as files (content/press/<batch>/*.md) for a one-off import:
 * a header with the post's fields, then the text in a tiny Markdown subset that
 * maps to the site's editor blocks: "## " heading, "- " list, "> " quote (the
 * last line can be the person quoted), [text](https://…) links, blank lines
 * between paragraphs. Pure: no I/O, so the tests run it directly.
 */
import type { BodyDoc, BodyNode } from "../../src/lib/content/body";

export interface PressFile {
  title: string;
  /** Address of the post (/noticias/<slug>); empty: made from the title. */
  slug: string;
  dek: string;
  /** Publication date of the original release, yyyy-mm-dd. */
  date: string;
  category: string;
  models: string[];
  sourceName: string;
  sourceUrl: string;
  credit: string;
  image: { file: string; alt: string; caption: string } | null;
  body: BodyDoc;
}

const REQUIRED = ["title", "date", "source_name", "source_url"] as const;

function header(text: string): { fields: Record<string, string>; rest: string } {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (lines[0]?.trim() !== "---") throw new Error('The file must start with a "---" header.');
  const end = lines.indexOf("---", 1);
  if (end < 0) throw new Error('The header must end with a "---" line.');
  const fields: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    if (!line.trim()) continue;
    const at = line.indexOf(":");
    if (at < 1) throw new Error(`Header line without "key: value": ${line}`);
    fields[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return { fields, rest: lines.slice(end + 1).join("\n") };
}

/** Text with [label](https://…) links → text nodes (links only to http/https). */
export function inline(text: string): BodyNode[] {
  const nodes: BodyNode[] = [];
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) nodes.push({ type: "text", text: text.slice(last, match.index) });
    nodes.push({
      type: "text",
      text: match[1]!,
      marks: [{ type: "link", attrs: { href: match[2]! } }],
    });
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push({ type: "text", text: text.slice(last) });
  return nodes;
}

const paragraph = (text: string): BodyNode => ({ type: "paragraph", content: inline(text) });

export function markdownBody(text: string): BodyDoc {
  const blocks = text
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
    )
    .filter((lines) => lines.length);
  const content: BodyNode[] = blocks.map((lines) => {
    if (lines.length === 1 && lines[0]!.startsWith("## ")) {
      return {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: lines[0]!.slice(3).trim() }],
      };
    }
    if (lines.every((l) => l.startsWith("- "))) {
      return {
        type: "bulletList",
        content: lines.map((l) => ({ type: "listItem", content: [paragraph(l.slice(2).trim())] })),
      };
    }
    if (lines.every((l) => l.startsWith("> "))) {
      return { type: "blockquote", content: lines.map((l) => paragraph(l.slice(2).trim())) };
    }
    if (lines.some((l) => /^(## |- |> )/.test(l))) {
      throw new Error(
        `Mixed block (leave a blank line around headings, lists and quotes): ${lines[0]}`,
      );
    }
    return paragraph(lines.join(" "));
  });
  return { type: "doc", content };
}

export function parsePressFile(text: string): PressFile {
  const { fields, rest } = header(text);
  for (const key of REQUIRED) {
    if (!fields[key]) throw new Error(`Missing "${key}" in the header.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date!)) throw new Error("date must be yyyy-mm-dd.");
  if (!/^https?:\/\/\S+$/.test(fields.source_url!))
    throw new Error("source_url must be a full URL.");
  const image = fields.image
    ? {
        file: fields.image,
        alt: fields.image_alt ?? "",
        caption: fields.image_caption ?? "",
      }
    : null;
  if (image && !image.alt) throw new Error("An image needs image_alt (alternative text).");
  if (image && !fields.credit) throw new Error("An image needs its credit (rule 3).");
  const body = markdownBody(rest);
  if (!body.content.length) throw new Error("The text is empty.");
  if (fields.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fields.slug)) {
    throw new Error("slug: lowercase letters, numbers and hyphens only.");
  }
  if (fields.slug && fields.slug.length > 80) throw new Error("slug: up to 80 characters.");
  return {
    title: fields.title!,
    slug: fields.slug ?? "",
    dek: fields.dek ?? "",
    date: fields.date!,
    category: fields.category ?? "",
    models: (fields.models ?? "")
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean),
    sourceName: fields.source_name!,
    sourceUrl: fields.source_url!,
    credit: fields.credit ?? "",
    image,
    body,
  };
}
