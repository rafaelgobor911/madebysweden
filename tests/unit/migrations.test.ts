import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const DIR = path.resolve(import.meta.dirname, "../../supabase/migrations");

// D-07: the shared project's `public` schema belongs to Buy My Volvo.
describe("migrations", () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".sql"));

  it("exist and follow AAAAMMDDHHMMSS_name.sql", () => {
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(f).toMatch(/^\d{14}_[a-z0-9_]+\.sql$/);
  });

  it("never touch the public schema (it belongs to Buy My Volvo)", () => {
    for (const f of files) {
      const sql = readFileSync(path.join(DIR, f), "utf8")
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n");
      expect(sql, f).not.toMatch(/\bpublic\s*\./i);
      expect(sql, f).not.toMatch(/schema\s+public\b/i);
    }
  });
});
