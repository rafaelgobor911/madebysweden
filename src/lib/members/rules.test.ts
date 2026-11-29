import { describe, expect, it } from "vitest";

import { handleSchema, safeNext, signupSchema, suggestHandle } from "./rules";

describe("handles", () => {
  it("suggests a handle from the name, without accents or spaces", () => {
    expect(suggestHandle("João da Silva")).toBe("joao.da.silva");
    expect(suggestHandle("  Ana  ")).toBe("ana");
    expect(suggestHandle("!")).toBe("");
  });

  it("accepts the site's pattern and refuses reserved words", () => {
    expect(handleSchema.safeParse("Marina.C").data).toBe("marina.c");
    expect(handleSchema.safeParse("a").success).toBe(false);
    expect(handleSchema.safeParse("-abc").success).toBe(false);
    expect(handleSchema.safeParse("com espaço").success).toBe(false);
    expect(handleSchema.safeParse("volvo-cars-global").success).toBe(false);
    expect(handleSchema.safeParse("admin").success).toBe(false);
  });
});

describe("signupSchema", () => {
  const ok = {
    name: "Ana",
    handle: "ana",
    email: "ANA@Example.com ",
    password: "12345678",
    accept: true,
  };

  it("normalizes the e-mail and requires accepting the terms", () => {
    expect(signupSchema.parse(ok).email).toBe("ana@example.com");
    expect(signupSchema.safeParse({ ...ok, accept: false }).success).toBe(false);
    expect(signupSchema.safeParse({ ...ok, password: "1234567" }).success).toBe(false);
  });
});

describe("safeNext", () => {
  it("keeps internal paths and refuses everything else", () => {
    expect(safeNext("/forum/t/abc?x=1")).toBe("/forum/t/abc?x=1");
    expect(safeNext("https://evil.example")).toBe("/conta");
    expect(safeNext("//evil.example")).toBe("/conta");
    expect(safeNext("/admin/usuarios")).toBe("/conta");
    expect(safeNext(undefined, "/")).toBe("/");
  });
});
