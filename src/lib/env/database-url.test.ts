import { describe, expect, it } from "vitest";

import { databaseUrlProblem } from "./database-url";

describe("databaseUrlProblem", () => {
  it("accepts the Supabase poolers and a local database", () => {
    expect(
      databaseUrlProblem(
        "postgresql://postgres.abcdefgh:Senha123@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
      ),
    ).toBeNull();
    expect(
      databaseUrlProblem("postgresql://postgres:postgres@127.0.0.1:5432/madebysweden"),
    ).toBeNull();
  });

  it("explains the direct address (IPv6 only: unreachable from Vercel and GitHub)", () => {
    expect(
      databaseUrlProblem(
        "postgresql://postgres:Senha123@db.abcdefghijklmnop.supabase.co:5432/postgres",
      ),
    ).toMatch(/pooler\.supabase\.com/);
  });

  it("explains the usual copy-and-paste mistakes", () => {
    expect(databaseUrlProblem('"postgresql://u:p@h/db"')).toMatch(/aspas/);
    expect(databaseUrlProblem("DATABASE_URL=postgresql://u:p@h/db")).toMatch(/sem o nome/);
    expect(databaseUrlProblem("postgresql://postgres:[YOUR-PASSWORD]@h:6543/postgres")).toMatch(
      /YOUR-PASSWORD/,
    );
  });
});
