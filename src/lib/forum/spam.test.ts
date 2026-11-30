import { describe, expect, it } from "vitest";

import { b } from "@/lib/content/body";

import { permissionsFor } from "./levels";
import {
  extractLinks,
  judgeContent,
  linkHost,
  matchTerms,
  normalize,
  sameOrSubdomain,
} from "./spam";

const terms = [
  { term: "renda extra", action: "review" as const },
  { term: "ganhe dinheiro", action: "block" as const },
];
const lists = { terms, domains: ["bit.ly", "spam.example"] };

const withLink = (href: string) =>
  b.doc({
    type: "paragraph",
    content: [{ type: "text", text: "veja", marks: [{ type: "link", attrs: { href } }] }],
  });

describe("terms", () => {
  it("matches whole words, ignoring case and accents; block wins over review", () => {
    expect(normalize("Ganhe DINHEIRO já")).toBe("ganhe dinheiro ja");
    expect(matchTerms("Quer RENDA EXTRA?", terms)?.action).toBe("review");
    expect(matchTerms("rendaextra", terms)).toBeNull();
    expect(matchTerms("renda extra e ganhe dinheiro", terms)?.action).toBe("block");
    expect(matchTerms("Câmbio Powershift", terms)).toBeNull();
  });
});

describe("links", () => {
  it("finds link marks and typed addresses, and reads their hosts", () => {
    const doc = b.doc(
      b.p("olhe https://www.exemplo.com.br/a e www.outro.com"),
      withLink("https://bit.ly/x"),
      withLink("/forum/t/1042"),
    );
    expect(extractLinks(doc)).toEqual([
      "https://www.exemplo.com.br/a",
      "www.outro.com",
      "https://bit.ly/x",
      "/forum/t/1042",
    ]);
    expect(linkHost("/forum")).toBeNull();
    expect(linkHost("www.outro.com")).toBe("www.outro.com");
    expect(sameOrSubdomain("go.bit.ly", "bit.ly")).toBe(true);
    expect(sameOrSubdomain("notbit.ly", "bit.ly")).toBe(false);
  });
});

describe("judgeContent", () => {
  const level0 = permissionsFor(0);
  const level1 = permissionsFor(1);
  const judge = (doc = b.doc(b.p("texto")), perms = level1, images = 0, title?: string) =>
    judgeContent(
      { text: doc.content.map(() => "").join("") || "texto", title, doc, images },
      lists,
      perms,
      ["mbs-staging.example"],
    );

  it("refuses blocked terms and domains", () => {
    expect(
      judgeContent({ text: "Ganhe dinheiro fácil", doc: b.doc(), images: 0 }, lists, level1).refuse,
    ).toMatch(/termo/);
    expect(judge(withLink("https://go.spam.example/oferta")).refuse).toMatch(/bloqueado/);
  });

  it("holds review terms, also in the title", () => {
    expect(
      judgeContent({ text: "ok", title: "Renda extra", doc: b.doc(), images: 0 }, lists, level1),
    ).toEqual({
      review: true,
    });
  });

  it("keeps outside links for level 1, but allows this site and Buy My Volvo at level 0", () => {
    expect(judge(withLink("https://youtube.com/watch?v=1"), level0).refuse).toMatch(/Amaciando/);
    expect(judge(withLink("https://youtube.com/watch?v=1"), level1)).toEqual({});
    expect(judge(withLink("https://buymyvolvo.com.br/volvo/xc60"), level0)).toEqual({});
    expect(judge(withLink("https://mbs-staging.example/forum"), level0)).toEqual({});
    expect(judge(withLink("/u/marina.c"), level0)).toEqual({});
  });

  it("limits images at level 0", () => {
    expect(judge(b.doc(b.p("x")), level0, 3).refuse).toMatch(/2 imagens/);
    expect(judge(b.doc(b.p("x")), level0, 2)).toEqual({});
  });
});
