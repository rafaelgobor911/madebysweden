/** Small builders for the legal texts (TipTap JSON, rendered by components/mbs/body.tsx). */
import { b, type BodyDoc, type BodyNode } from "@/lib/content/body";

type Part = string | { text: string; href: string } | { bold: string };

/** Paragraph with plain text, links and bold parts. */
export function para(...parts: Part[]): BodyNode {
  return {
    type: "paragraph",
    content: parts.map((part) =>
      typeof part === "string"
        ? { type: "text", text: part }
        : "href" in part
          ? { type: "text", text: part.text, marks: [{ type: "link", attrs: { href: part.href } }] }
          : { type: "text", text: part.bold, marks: [{ type: "bold" }] },
    ),
  };
}

export const h2 = b.h2;
export const p = b.p;
export const ul = b.ul;

export interface LegalText {
  slug: "termos" | "privacidade" | "regras-do-forum" | "cookies";
  title: string;
  /** Short description (metadata). */
  description: string;
  body: BodyDoc;
}

export const doc = (...content: BodyNode[]): BodyDoc => b.doc(...content);

/**
 * Who answers for the site (Rafa's answer on 30/11/2026, D-101). The CPF/CNPJ
 * is not in the code (the repository is public): the pages fill this token
 * from LEGAL_CONTROLLER_DOCUMENT.
 */
export const CONTROLLER = {
  name: "Rafael Gobor",
  email: "falecom@madebysweden.com.br",
  forum: "Curitiba (PR)",
} as const;

export const DOCUMENT_TOKEN = "{{documento do responsável}}";
