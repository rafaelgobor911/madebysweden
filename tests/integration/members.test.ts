import postgres from "postgres";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  addMemberPhoto,
  deleteVehicle,
  LimitError,
  listGarage,
  saveVehicle,
} from "@/lib/members/garage";
import {
  acceptCurrentLegal,
  deleteMemberData,
  exportMemberData,
  pendingLegal,
  StaffAccountError,
} from "@/lib/members/privacy";
import { HandleTakenError, onboardMember } from "@/lib/members/profiles";
import { processImage } from "@/lib/media/process";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("member accounts", () => {
  let sql: postgres.Sql;
  const stored = new Map<string, Buffer>();
  const storage = {
    kind: "local" as const,
    put: async (path: string, data: Buffer) => void stored.set(path, data),
    remove: async (paths: string[]) => paths.forEach((p) => stored.delete(p)),
  };
  const user = { id: "00000000-0000-4000-8000-000000000001", email: "membro.teste@example.com" };
  let profileId = "";

  beforeAll(async () => {
    sql = postgres(url!, { max: 3, onnotice: () => {} });
    await sql`delete from mbs.profiles where email = ${user.email} or handle in ('membro.teste', 'rafa.copia')`;
  });
  afterAll(async () => {
    await sql`delete from mbs.profiles where email = ${user.email}`;
    await sql.end();
  });

  it("onboards a member with the current legal texts and refuses a taken handle", async () => {
    profileId = await onboardMember(sql, user, { name: "Membro Teste", handle: "membro.teste" });
    expect(await pendingLegal(sql, profileId)).toEqual([]);
    const [prefs] =
      await sql`select replies, newsletter from mbs.email_preferences where profile_id = ${profileId}`;
    expect(prefs).toEqual({ replies: true, newsletter: false });

    await expect(
      onboardMember(
        sql,
        { id: "00000000-0000-4000-8000-000000000002", email: "x@example.com" },
        {
          name: "Outro",
          handle: "rafa",
        },
      ),
    ).rejects.toBeInstanceOf(HandleTakenError);
  });

  it("asks again when a legal text gets a new version", async () => {
    await sql`update mbs.terms_acceptances set version = '2000-01-01' where profile_id = ${profileId} and document = 'termos'`;
    expect(await pendingLegal(sql, profileId)).toEqual(["termos"]);
    await acceptCurrentLegal(sql, profileId);
    expect(await pendingLegal(sql, profileId)).toEqual([]);
  });

  it("keeps one main car, picks the generation by year and caps photos", async () => {
    const first = await saveVehicle(sql, profileId, null, {
      modelId: "xc60",
      year: 2019,
      version: "T8",
      color: null,
      km: null,
      ownership: "own",
      isPrimary: false,
    });
    const second = await saveVehicle(sql, profileId, null, {
      modelId: "v40",
      year: 2015,
      version: null,
      color: "Branco",
      km: 120000,
      ownership: "owned",
      isPrimary: true,
    });
    let garage = await listGarage(sql, profileId);
    expect(garage.map((v) => [v.id, v.isPrimary])).toEqual([
      [second, true],
      [first, false],
    ]);
    expect(garage.find((v) => v.id === first)?.generationName).not.toBeNull();

    const image = await processImage(
      await sharp({ create: { width: 800, height: 600, channels: 3, background: "#335544" } })
        .jpeg()
        .toBuffer(),
    );
    for (let i = 0; i < 6; i++) {
      await addMemberPhoto(sql, storage, profileId, image, {
        kind: "garage",
        vehicleId: first,
        alt: "XC60",
      });
    }
    await expect(
      addMemberPhoto(sql, storage, profileId, image, {
        kind: "garage",
        vehicleId: first,
        alt: "XC60",
      }),
    ).rejects.toBeInstanceOf(LimitError);

    // Deleting the main car makes the remaining one the main car, and removes its photos.
    await deleteVehicle(sql, storage, profileId, second);
    garage = await listGarage(sql, profileId);
    expect(garage).toHaveLength(1);
    expect(garage[0]!.isPrimary).toBe(true);
    expect(garage[0]!.photos).toHaveLength(6);
  });

  it("exports the member's data and deletes it, files included; staff accounts are refused", async () => {
    const data = await exportMemberData(sql, profileId, user.email);
    expect(data.conta).toMatchObject({ apelido: "membro.teste", email_de_login: user.email });
    expect(data.garagem[0]?.fotos).toHaveLength(6);

    const filesBefore = stored.size;
    expect(filesBefore).toBeGreaterThan(0);
    await deleteMemberData(sql, storage, profileId, user.email);
    expect(stored.size).toBe(0);
    const [row] = await sql`select 1 from mbs.profiles where id = ${profileId}`;
    expect(row).toBeUndefined();
    const [vehicles] =
      await sql`select count(*)::int as n from mbs.garage_vehicles where profile_id = ${profileId}`;
    expect(vehicles!.n).toBe(0);

    const [staff] = await sql<{ id: string }[]>`select id from mbs.profiles where handle = 'rafa'`;
    await expect(
      deleteMemberData(sql, storage, staff!.id, "rafa@example.com"),
    ).rejects.toBeInstanceOf(StaffAccountError);
  });
});
