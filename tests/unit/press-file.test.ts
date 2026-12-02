import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { inline, markdownBody, parsePressFile } from "../../scripts/content/press-file";
import { bodySchema } from "../../src/lib/admin/post-form";

const BATCH = path.join(process.cwd(), "content", "press", "2026-volvo-car-brasil");

describe("press files", () => {
  it("reads every file of the Volvo Car Brasil batch into a valid post", async () => {
    const files = (await readdir(BATCH)).filter((f) => f.endsWith(".md"));
    expect(files).toHaveLength(5);
    for (const file of files) {
      const press = parsePressFile(await readFile(path.join(BATCH, file), "utf8"));
      expect(bodySchema.safeParse(press.body).success).toBe(true);
      expect(press.title.length).toBeLessThanOrEqual(200);
      expect(press.dek.length).toBeLessThanOrEqual(300);
      expect(press.date).toBe(file.slice(0, 10));
      expect(press.sourceName).toBe("Volvo Car Brasil");
      expect(press.slug.length).toBeGreaterThan(10);
      // nothing personal from the press office (phones, e-mails) goes to the site
      const text = JSON.stringify(press.body);
      expect(text).not.toMatch(/\+55|@volvocars\.com|casulocolab/);
      if (press.image) {
        expect(press.credit).toMatch(/^Foto: .*Volvo Cars \/ divulgação$/);
        expect(press.image.alt.length).toBeGreaterThan(20);
        await expect(readFile(path.join(BATCH, press.image.file))).resolves.toBeTruthy();
      }
    }
  });

  it("maps headings, lists, quotes and links to editor blocks", () => {
    const doc = markdownBody(
      [
        "Primeiro parágrafo,",
        "na mesma linha.",
        "",
        "## Título",
        "",
        "- um",
        "- dois",
        "",
        "> Uma fala.",
        "> Quem falou",
        "",
        "Veja a [biblioteca](https://example.com/a).",
      ].join("\n"),
    );
    expect(doc.content.map((n) => n.type)).toEqual([
      "paragraph",
      "heading",
      "bulletList",
      "blockquote",
      "paragraph",
    ]);
    expect(doc.content[0]!.content![0]!.text).toBe("Primeiro parágrafo, na mesma linha.");
    expect(doc.content[3]!.content).toHaveLength(2);
    expect(inline("Veja a [biblioteca](https://example.com/a).")).toEqual([
      { type: "text", text: "Veja a " },
      {
        type: "text",
        text: "biblioteca",
        marks: [{ type: "link", attrs: { href: "https://example.com/a" } }],
      },
      { type: "text", text: "." },
    ]);
    // only web links become links
    expect(inline("[x](javascript:alert(1))")).toEqual([
      { type: "text", text: "[x](javascript:alert(1))" },
    ]);
  });

  it("refuses files without the required fields or an image credit", () => {
    expect(() => parsePressFile("sem cabeçalho")).toThrow(/---/);
    expect(() => parsePressFile("---\ntitle: X\n---\nTexto")).toThrow(/date/);
    expect(() =>
      parsePressFile(
        "---\ntitle: X\ndate: 2026-01-01\nsource_name: S\nsource_url: https://s.example\nimage: a.jpg\nimage_alt: Uma foto de teste\n---\nTexto",
      ),
    ).toThrow(/credit/);
  });
});
