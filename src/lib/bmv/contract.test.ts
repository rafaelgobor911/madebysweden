import { describe, expect, it } from "vitest";

import { listingRowSchema, listingsQuery } from "./cars";

// Live contract with Buy My Volvo (D-08): with BMV_SUPABASE_URL and BMV_SUPABASE_ANON_KEY
// set, reads real active cars as anon and checks every row still has the shape the MBS
// expects. Skipped without them (CI and local runs have no access to the BMV).

const url = process.env.BMV_SUPABASE_URL?.replace(/\/+$/, "");
const key = process.env.BMV_SUPABASE_ANON_KEY;

describe.skipIf(!url || !key)("BMV REST contract (live)", () => {
  it("returns active cars in the expected shape, with the total", async () => {
    const res = await fetch(`${url}/rest/v1/listings?${listingsQuery({ limit: 20 })}`, {
      headers: { apikey: key!, Authorization: `Bearer ${key}`, Prefer: "count=exact" },
    });
    expect(res.status).toBeLessThan(300);
    expect(res.headers.get("content-range")).toMatch(/\/\d+$/);
    const rows = (await res.json()) as unknown[];
    for (const row of rows) expect(listingRowSchema.safeParse(row).error).toBeUndefined();
  });
});
