import { describe, expect, it } from "vitest";

import {
  fitLabel,
  formatPhone,
  formatPrice,
  normalizeWhatsapp,
  parsePrice,
  partNumber,
  partPath,
  partSchema,
  whatsappLink,
} from "./rules";

const base = {
  title: "Rodas 19 originais",
  categoryId: "rodas-e-pneus",
  condition: "used",
  price: "6.500",
  negotiable: false,
  partNumber: "",
  city: "Curitiba",
  uf: "PR",
  whatsapp: "(41) 99999-0000",
  email: "",
  description: "Jogo de quatro rodas originais com pneus.",
  fits: [{ modelId: "xc60", yearFrom: "2018", yearTo: "2025" }],
};

describe("prices and phones", () => {
  it("reads Brazilian prices and formats them", () => {
    expect(parsePrice("6.500")).toBe(650_000);
    expect(parsePrice("R$ 1.250,50")).toBe(125_050);
    expect(parsePrice("89,9")).toBe(8_990);
    expect(parsePrice("")).toBeNull();
    expect(parsePrice("12.34.5")).toBeNaN();
    expect(formatPrice(650_000).replace(/\s/g, " ")).toBe("R$ 6.500");
    expect(formatPrice(null)).toBe("A combinar");
  });

  it("normalizes WhatsApp numbers to E.164 and back", () => {
    expect(normalizeWhatsapp("(41) 99999-0000")).toBe("+5541999990000");
    expect(normalizeWhatsapp("+55 41 3333-4444")).toBe("+554133334444");
    expect(normalizeWhatsapp("041999990000")).toBe("+5541999990000");
    expect(normalizeWhatsapp("12345")).toBeNull();
    expect(formatPhone("+5541999990000")).toBe("(41) 99999-0000");
    expect(formatPhone("+554133334444")).toBe("(41) 3333-4444");
    expect(whatsappLink("+5541999990000", "Rodas")).toMatch(
      /^https:\/\/wa\.me\/5541999990000\?text=/,
    );
  });

  it("builds and reads ad addresses", () => {
    expect(partPath({ slug: "rodas-19", number: 2207 })).toBe("/pecas/rodas-19-2207");
    expect(partNumber("rodas-19-2207")).toBe(2207);
    expect(partNumber("sem-numero")).toBeNull();
    expect(fitLabel({ name: "XC60", yearFrom: 2018, yearTo: 2025 })).toBe("XC60 (2018 a 2025)");
    expect(fitLabel({ name: "S60", yearFrom: 2011, yearTo: null })).toBe("S60 (desde 2011)");
    expect(fitLabel({ name: "EX30", yearFrom: null, yearTo: null })).toBe("EX30");
  });
});

describe("partSchema", () => {
  it("accepts a complete ad and normalizes it", () => {
    const r = partSchema.parse(base);
    expect(r).toMatchObject({ priceCents: 650_000, whatsapp: "+5541999990000", email: null });
    expect(r.fits[0]).toEqual({ modelId: "xc60", yearFrom: 2018, yearTo: 2025 });
  });

  it("takes 'a combinar' as no price", () => {
    expect(partSchema.parse({ ...base, price: "", negotiable: true }).priceCents).toBeNull();
  });

  it("needs a price or 'a combinar', a contact, a model and a sane range", () => {
    const issues = (v: object) =>
      partSchema.safeParse({ ...base, ...v }).error?.issues.map((i) => i.path[0]) ?? [];
    expect(issues({ price: "" })).toContain("price");
    expect(issues({ whatsapp: "", email: "" })).toContain("whatsapp");
    expect(issues({ whatsapp: "123" })).toContain("whatsapp");
    expect(issues({ fits: [] })).toContain("fits");
    expect(issues({ fits: [{ modelId: "xc60", yearFrom: "2020", yearTo: "2018" }] })).toContain(
      "fits",
    );
    expect(issues({ fits: [{ modelId: "xc60" }, { modelId: "xc60" }] })).toContain("fits");
  });
});
