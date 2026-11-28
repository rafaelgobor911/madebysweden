import { describe, expect, it } from "vitest";

import { b, bodyToText, headings, readingMinutes, slugify } from "./body";

describe("body helpers", () => {
  const doc = b.doc(
    b.p("O ERAD leva a força às rodas traseiras."),
    b.h2("O que é o ERAD"),
    b.ul(["Um", "Dois"]),
    b.h2("O que é o ERAD"),
    b.quote("Valeu cada real.", "marina.c"),
  );

  it("extracts plain text with paragraph breaks", () => {
    expect(bodyToText(doc)).toContain("O ERAD leva a força às rodas traseiras.\n\nO que é o ERAD");
    expect(bodyToText(doc)).toContain("Um\nDois");
  });

  it("gives headings unique, accent-free ids", () => {
    expect(headings(doc)).toEqual([
      { id: "o-que-e-o-erad", text: "O que é o ERAD" },
      { id: "o-que-e-o-erad-2", text: "O que é o ERAD" },
    ]);
  });

  it("slugifies Portuguese titles", () => {
    expect(slugify("Volvo Cars treina robôs: a fábrica de Ghent!")).toBe(
      "volvo-cars-treina-robos-a-fabrica-de-ghent",
    );
  });

  it("estimates at least one minute of reading", () => {
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes(Array(600).fill("palavra").join(" "))).toBe(3);
  });
});
