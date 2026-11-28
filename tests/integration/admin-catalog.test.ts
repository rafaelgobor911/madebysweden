import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createModel, deleteGeneration, getAdminModel, saveGeneration } from "@/lib/admin/catalog";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("admin catalog: models and generations", () => {
  let sql: postgres.Sql;
  const actor = "staff:test";
  beforeAll(async () => {
    sql = postgres(url!, { max: 3, onnotice: () => {} });
  });
  // The suite shares one database: leave nothing behind for the other files.
  afterAll(async () => {
    await sql`delete from mbs.vehicle_models where id = 'duett-teste'`;
    await sql`delete from mbs.vehicle_generations where id like 'xc60-teste%'`;
    await sql.end();
  });

  it("creates a model outside the BMV taxonomy and refuses a taken id", async () => {
    const data = { id: "duett-teste", name: "Duett", family: "classicos", brazil: true };
    expect(await createModel(sql, data, actor)).toBe(true);
    expect(await createModel(sql, data, actor)).toBe(false);
    const [row] = await sql`select in_bmv from mbs.vehicle_models where id = 'duett-teste'`;
    expect(row?.in_bmv).toBe(false);
    const [log] = await sql`
      select action from mbs.audit_log where entity = 'model' and entity_id = 'duett-teste'`;
    expect(log?.action).toBe("model.create");
  });

  it("adds, edits and deletes generations with unique ids", async () => {
    const gen = { id: null, name: "Teste", yearStart: 2017, yearEnd: null, platform: "SPA" };
    const first = await saveGeneration(sql, "xc60", gen, actor);
    const second = await saveGeneration(sql, "xc60", gen, actor);
    expect(first).toBe("xc60-teste");
    expect(second).toBe("xc60-teste-2");

    await saveGeneration(sql, "xc60", { ...gen, id: first, yearEnd: 2025 }, actor);
    const model = await getAdminModel(sql, "xc60");
    expect(model?.generations.find((g) => g.id === first)).toMatchObject({
      yearStart: 2017,
      yearEnd: 2025,
    });

    // A generation is only touched through its own model.
    await deleteGeneration(sql, "xc90", second, actor);
    expect((await getAdminModel(sql, "xc60"))?.generations.some((g) => g.id === second)).toBe(true);
    await deleteGeneration(sql, "xc60", second, actor);
    expect((await getAdminModel(sql, "xc60"))?.generations.some((g) => g.id === second)).toBe(
      false,
    );
  });
});
