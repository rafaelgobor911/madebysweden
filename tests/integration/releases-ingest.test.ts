import { readFileSync } from "node:fs";

import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { readReleases } from "@/lib/releases/ingest";
import { memoryMailbox } from "@/lib/releases/mailbox";

const url = process.env.TEST_DATABASE_URL;
const FIXTURE = readFileSync(
  "fixtures/releases/2026-11-26-volvo-cars-hexagon-humanoids.eml",
  "utf8",
);

/** The real release with another Message-ID and URL (the seed already holds the original). */
const variant = (n: number) =>
  Buffer.from(
    FIXTURE.replace(
      "<SIlP0qtiRRetR224rmM_fw@geopod-ismtpd-3>",
      `<ingest-test-${n}@test>`,
    ).replaceAll("c4429415", `c99${n}`),
  );

const sameUrlOtherId = Buffer.from(
  FIXTURE.replace("<SIlP0qtiRRetR224rmM_fw@geopod-ismtpd-3>", "<ingest-test-dup@test>").replaceAll(
    "c4429415",
    "c991",
  ),
);

const stranger = Buffer.from(
  [
    "From: Someone <someone@example.com>",
    "To: releases@madebysweden.com.br",
    "Subject: Oferta imperdível",
    "Message-ID: <ingest-test-stranger@test>",
    "Date: Thu, 26 Nov 2026 10:00:00 +0000",
    "Content-Type: text/plain; charset=utf-8",
    "",
    "Compre agora.",
  ].join("\r\n"),
);

describe.skipIf(!url)("read-releases", () => {
  let sql: postgres.Sql;
  beforeAll(() => {
    sql = postgres(url!, { max: 3, onnotice: () => {} });
  });
  afterAll(async () => {
    await sql`delete from mbs.press_releases where original_url like '%,c99%'`;
    await sql`delete from mbs.inbound_emails where message_id like '<ingest-test-%'`;
    await sql.end();
  });

  const run = (raws: Buffer[], dryRun = false) =>
    readReleases(sql, { openMailbox: async () => memoryMailbox(raws) }, { dryRun });

  it("a dry run writes nothing", async () => {
    const result = await run([variant(1)], true);
    expect(result).toMatchObject({ status: "ok", stats: { releases: 1 } });
    const [row] =
      await sql`select 1 from mbs.inbound_emails where message_id = '<ingest-test-1@test>'`;
    expect(row).toBeUndefined();
  });

  it("stores releases, ignores strangers and skips duplicates", async () => {
    const result = await run([variant(1), stranger, sameUrlOtherId]);
    expect(result).toMatchObject({
      status: "ok",
      stats: { listed: 3, releases: 1, ignored: 1, duplicates: 1, errors: 0 },
    });

    const [release] = await sql`
      select r.status, r.title, r.blocks, r.images, s.name as source
      from mbs.press_releases r join mbs.release_sources s on s.id = r.source_id
      where r.original_url like '%,c991'`;
    expect(release).toMatchObject({
      status: "pending",
      title: "Volvo Cars trains Hexagon Robotics’ humanoids for manufacturing",
      source: "Volvo Cars Global (Cision)",
    });
    expect(release!.blocks).toHaveLength(11);
    expect(release!.images[0].url).toMatch(/^https:\/\/mb\.cision\.com\//);

    const statuses = await sql<{ message_id: string; status: string }[]>`
      select message_id, status from mbs.inbound_emails where message_id like '<ingest-test-%' order by message_id`;
    expect(statuses).toEqual([
      { message_id: "<ingest-test-1@test>", status: "release" },
      { message_id: "<ingest-test-dup@test>", status: "duplicate" },
      { message_id: "<ingest-test-stranger@test>", status: "ignored" },
    ]);
  });

  it("does nothing with e-mails it has already seen", async () => {
    const result = await run([variant(1), stranger, sameUrlOtherId, variant(2)]);
    expect(result.stats).toMatchObject({ listed: 4, releases: 1, ignored: 0, duplicates: 0 });
  });

  it("records a mailbox that cannot be opened as a failed run", async () => {
    const result = await readReleases(sql, {
      openMailbox: async () => {
        throw new Error("AUTHENTICATIONFAILED");
      },
    });
    expect(result).toMatchObject({ status: "error", error: "AUTHENTICATIONFAILED" });
  });
});
