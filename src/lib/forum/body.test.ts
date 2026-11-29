import { describe, expect, it } from "vitest";

import { b } from "@/lib/content/body";

import {
  excerpt,
  ForumBodyError,
  forumHref,
  linkMentions,
  mentionedHandles,
  sanitizeForumBody,
} from "./body";

const IMG = "11111111-2222-4333-8444-555555555555";

describe("sanitizeForumBody", () => {
  it("keeps the allowed blocks and marks and drops everything else", () => {
    const { doc, text } = sanitizeForumBody({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Título" }] },
        {
          type: "paragraph",
          attrs: { style: "color:red" },
          content: [
            { type: "text", text: "Oi ", marks: [{ type: "bold" }, { type: "underline" }] },
            {
              type: "text",
              text: "link",
              marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
            },
            {
              type: "text",
              text: " ok",
              marks: [{ type: "link", attrs: { href: "https://example.com" } }],
            },
          ],
        },
        { type: "youtube", attrs: { src: "https://youtu.be/x" } },
        { type: "bulletList", content: [{ type: "listItem", content: [b.p("item")] }] },
        { type: "bulletList", content: [] },
      ],
    });
    expect(doc.content.map((n) => n.type)).toEqual(["paragraph", "bulletList"]);
    expect(doc.content[0]!.attrs).toBeUndefined();
    expect(doc.content[0]!.content).toEqual([
      { type: "text", text: "Oi ", marks: [{ type: "bold" }] },
      { type: "text", text: "link" },
      {
        type: "text",
        text: " ok",
        marks: [{ type: "link", attrs: { href: "https://example.com/" } }],
      },
    ]);
    expect(text).toBe("Oi link ok\n\nitem");
  });

  it("keeps only images the author may use, without the preview address", () => {
    const { doc, imageIds } = sanitizeForumBody(
      {
        type: "doc",
        content: [
          { type: "image", attrs: { mediaId: IMG, src: "blob:x", alt: "Motor" } },
          { type: "image", attrs: { mediaId: "99999999-2222-4333-8444-555555555555" } },
        ],
      },
      (id) => id === IMG,
    );
    expect(doc.content).toEqual([{ type: "image", attrs: { mediaId: IMG, alt: "Motor" } }]);
    expect(imageIds).toEqual([IMG]);
  });

  it("refuses empty and oversized texts", () => {
    expect(() => sanitizeForumBody(b.doc(b.p(""), b.p("")))).toThrow(ForumBodyError);
    expect(() => sanitizeForumBody("not json")).toThrow(ForumBodyError);
    expect(() => sanitizeForumBody(b.doc(b.p("x".repeat(20_001))))).toThrow(/20\.000/);
  });

  it("accepts http(s) and site paths only", () => {
    expect(forumHref("/u/marina.c")).toBe("/u/marina.c");
    expect(forumHref("//evil.example")).toBeNull();
    expect(forumHref("data:text/html,x")).toBeNull();
    expect(forumHref("http://example.com/a b")).toBe("http://example.com/a%20b");
  });
});

describe("mentions", () => {
  it("finds @handles outside links and code and links the existing ones", () => {
    const doc = b.doc(b.p("Valeu @tecnico.ricardo, e @ninguem. E-mail: x@exemplo.com."), {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "@seu.ademir",
          marks: [{ type: "link", attrs: { href: "/u/seu.ademir" } }],
        },
        { type: "text", text: " @codigo", marks: [{ type: "code" }] },
      ],
    });
    expect(mentionedHandles(doc).sort()).toEqual(["ninguem", "seu.ademir", "tecnico.ricardo"]);
    const linked = linkMentions(doc, new Set(["tecnico.ricardo"]));
    expect(linked.content[0]!.content).toEqual([
      { type: "text", text: "Valeu " },
      {
        type: "text",
        text: "@tecnico.ricardo",
        marks: [{ type: "link", attrs: { href: "/u/tecnico.ricardo" } }],
      },
      { type: "text", text: ", e @ninguem. E-mail: x@exemplo.com." },
    ]);
  });

  it("cuts excerpts on a character limit", () => {
    expect(excerpt("a  b\n\nc")).toBe("a b c");
    expect(excerpt("x".repeat(200), 10)).toBe(`${"x".repeat(9)}…`);
  });
});
