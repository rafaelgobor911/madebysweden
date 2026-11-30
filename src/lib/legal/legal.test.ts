import { describe, expect, it } from "vitest";

import type { BodyNode } from "@/lib/content/body";
import { LEGAL_VERSIONS } from "@/lib/members/rules";

import { LEGAL_TEXTS, legalVersion } from ".";

const ALLOWED = new Set(["paragraph", "heading", "bulletList", "listItem", "text"]);

describe("legal texts", () => {
  it("has a text for every document members accept, each with its version", () => {
    for (const doc of Object.keys(LEGAL_VERSIONS)) {
      expect(LEGAL_TEXTS[doc as keyof typeof LEGAL_TEXTS]).toBeDefined();
      expect(legalVersion(doc as keyof typeof LEGAL_TEXTS)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(legalVersion("cookies")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("uses only simple blocks and internal links", () => {
    for (const text of Object.values(LEGAL_TEXTS)) {
      const walk = (n: BodyNode) => {
        expect(ALLOWED.has(n.type), `${text.slug}: ${n.type}`).toBe(true);
        for (const m of n.marks ?? []) {
          if (m.type === "link") expect(m.attrs?.href).toMatch(/^\/[a-z-]+$/);
        }
        n.content?.forEach(walk);
      };
      text.body.content.forEach(walk);
      expect(text.body.content.length).toBeGreaterThan(3);
      // CPF/CNPJ never in the (public) code: they come from LEGAL_CONTROLLER_DOCUMENT
      expect(JSON.stringify(text.body)).not.toMatch(
        /\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}/,
      );
    }
  });
});
