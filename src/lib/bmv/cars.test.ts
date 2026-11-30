import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  bmvModelIds,
  listingRowSchema,
  listingsQuery,
  parseListings,
  totalFromRange,
} from "./cars";

// Contract with Buy My Volvo (D-08): the query asks only for columns anon can read,
// and a row in PostgREST's shape becomes the card. The live half of this contract
// runs in contract.test.ts when BMV_SUPABASE_URL is set.

const fixture = JSON.parse(
  readFileSync(path.join(process.cwd(), "tests/fixtures/bmv/listings.json"), "utf8"),
) as unknown[];
const base = { supabaseUrl: "https://bmv.supabase.co", bmvUrl: "https://buymyvolvo.com.br" };
const nbsp = (s: string) => s.replace(/\s/g, " ");

describe("BMV cars", () => {
  it("asks for active cars, featured first, one cover photo, by model and variants", () => {
    const q = new URLSearchParams(listingsQuery({ modelIds: bmvModelIds("v40"), limit: 3 }));
    expect(q.get("status")).toBe("eq.active");
    expect(q.get("order")).toBe("is_featured.desc,first_seen_at.desc,id.asc");
    expect(q.get("limit")).toBe("3");
    expect(q.get("photos.limit")).toBe("1");
    expect(q.get("model_id")).toMatch(/^in\.\(v40,[a-z0-9-]+\)$/);
    // never the phone or internal fields (not granted to anon on the BMV)
    expect(q.get("select")).not.toMatch(/phone|seller_id|contact|raw|source/);
    expect(new URLSearchParams(listingsQuery({ limit: 6 })).has("model_id")).toBe(false);
    expect(listingsQuery({ modelIds: ["xc60);drop"], limit: 1 })).not.toContain("drop");
  });

  it("turns rows into cards like BMV's own (title, years, km, price, place, photo, link)", () => {
    const cars = parseListings(fixture, base);
    expect(cars).toHaveLength(2); // the broken row is dropped
    const [xc60, v40] = cars;
    expect(xc60).toMatchObject({
      title: "Volvo XC60 T8 Inscription",
      years: "2019/2020",
      km: "61.000 km",
      place: "Campinas/SP",
      url: "https://buymyvolvo.com.br/anuncio/volvo-xc60-t8-inscription-2020-campinas-sp-a1b2c3",
    });
    expect(nbsp(xc60!.price)).toBe("R$ 219.900");
    expect(xc60!.photo?.src).toBe(
      "https://bmv.supabase.co/storage/v1/object/public/listing-photos/0b1f3c2e-8a4d-4f6b-9c1e-2d3f4a5b6c7d/5e6f7a8b-9c0d-4e1f-a2b3-c4d5e6f7a8b9-640.webp",
    );
    expect(xc60!.photo?.srcSet).toContain("-1600.webp 1600w");
    expect(v40).toMatchObject({
      title: "Volvo V40",
      years: "2017",
      km: "km não informado",
      price: "Preço não informado",
      place: "MG",
      photo: null,
    });
  });

  it("ignores photo paths outside BMV's pattern and reads the total", () => {
    const row = listingRowSchema.parse({
      ...(fixture[0] as object),
      photos: [{ storage_path: "../../segredo", width: 1, height: 1, position: 0 }],
    });
    expect(parseListings([row], base)[0]!.photo).toBeNull();
    expect(totalFromRange("0-2/12")).toBe(12);
    expect(totalFromRange("*/0")).toBe(0);
    expect(totalFromRange(null)).toBeNull();
    expect(() => parseListings({ message: "erro" }, base)).toThrow();
  });
});
