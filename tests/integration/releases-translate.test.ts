import { readFileSync } from "node:fs";

import postgres from "postgres";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { ParseClient } from "@/lib/ai/claude";
import { readReleases } from "@/lib/releases/ingest";
import { memoryMailbox } from "@/lib/releases/mailbox";
import { type DraftNotice, translateReleases, type TranslateDeps } from "@/lib/releases/pipeline";
import { type Translation, translateRelease } from "@/lib/releases/translate";

const url = process.env.TEST_DATABASE_URL;
const FIXTURE = readFileSync(
  "fixtures/releases/2026-11-26-volvo-cars-hexagon-humanoids.eml",
  "utf8",
);
const variant = (n: number) =>
  Buffer.from(
    FIXTURE.replace(
      "<SIlP0qtiRRetR224rmM_fw@geopod-ismtpd-3>",
      `<translate-test-${n}@test>`,
    ).replaceAll("c4429415", `c88${n}`),
  );

const translation = (over: Partial<Translation> = {}): Translation => ({
  title: "Volvo Cars treina robôs humanoides da Hexagon em Ghent",
  dek: "Os robôs AEON aprendem tarefas reais na fábrica belga antes de um piloto em 2027.",
  seo_title: "Volvo Cars treina robôs humanoides em Ghent",
  seo_description: "A Volvo Cars levou robôs AEON, da Hexagon, para a fábrica de Ghent.",
  blocks: [
    {
      kind: "paragraph",
      text: "A Volvo Cars levou robôs humanoides AEON para a fábrica de Ghent.",
    },
    { kind: "heading", text: "Por que a forma humana?" },
    { kind: "paragraph", text: "Braços robóticos fixos não têm a flexibilidade necessária." },
  ],
  image_captions: ["Treinamento do robô AEON"],
  category: "tecnologia-e-seguranca",
  tags: ["robotica", "tag-que-nao-existe"],
  models: ["xc60", "modelo-inventado"],
  notes: "Conferir o cargo de Magnus Nilsson.",
  ...over,
});

/** A Claude stand-in: answers with `answers` in order and records each request. */
function fakeClient(answers: (Translation | "refusal" | Error)[]) {
  const calls: Record<string, unknown>[] = [];
  const client = {
    async parse(params: Record<string, unknown>) {
      calls.push(params);
      const next = answers.shift() ?? translation();
      if (next instanceof Error) throw next;
      const usage = {
        input_tokens: 3000,
        output_tokens: 1500,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 0,
      };
      if (next === "refusal") {
        return { stop_reason: "refusal", parsed_output: null, usage, model: params.model };
      }
      return { stop_reason: "end_turn", parsed_output: next, usage, model: params.model };
    },
  } as unknown as ParseClient;
  return { client, calls };
}

describe.skipIf(!url)("translate-releases", () => {
  let sql: postgres.Sql;
  let photo: Buffer;
  const stored = new Map<string, Buffer>();
  const notices: DraftNotice[][] = [];

  const deps = (client: ParseClient, over: Partial<TranslateDeps> = {}): TranslateDeps => ({
    translate: (release, context) =>
      translateRelease(release, context, { client, model: "claude-opus-5-5" }),
    model: "claude-opus-5-5",
    fetchImage: async () => photo,
    storage: { kind: "local", put: async (path, data) => void stored.set(path, data) },
    notify: async (drafts) => void notices.push(drafts),
    ...over,
  });

  const releaseOf = async (n: number) =>
    (await sql`select * from mbs.press_releases where original_url like ${`%,c88${n}`}`)[0]!;

  beforeAll(async () => {
    sql = postgres(url!, { max: 3, onnotice: () => {} });
    photo = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: { r: 30, g: 60, b: 50 } },
    })
      .jpeg()
      .toBuffer();
  });

  beforeEach(async () => {
    // Only this file's releases are in the queue.
    await sql`update mbs.press_releases set status = 'discarded' where status in ('pending', 'error', 'translating')`;
  });

  afterAll(async () => {
    const posts = await sql<{ post_id: string | null }[]>`
      select post_id from mbs.press_releases where original_url like '%,c88%'`;
    const ids = posts.map((p) => p.post_id).filter((id): id is string => !!id);
    if (ids.length) {
      await sql`delete from mbs.media where id in (select featured_media_id from mbs.posts where id in ${sql(ids)})`;
      await sql`delete from mbs.posts where id in ${sql(ids)}`;
    }
    await sql`delete from mbs.press_releases where original_url like '%,c88%'`;
    await sql`delete from mbs.inbound_emails where message_id like '<translate-test-%'`;
    await sql.end();
  });

  it("turns a pending release into a draft press release post, never published", async () => {
    await readReleases(sql, { openMailbox: async () => memoryMailbox([variant(1)]) });
    const { client, calls } = fakeClient([translation()]);

    const result = await translateReleases(sql, deps(client));
    expect(result).toMatchObject({
      status: "ok",
      stats: { translated: 1, errors: 0, notified: true },
    });
    // 3000 input + 1500 output tokens on Opus 5.5: 3000 × 4 + 1500 × 20 per million = US$ 0.042
    expect(result.stats.costUsd).toBeCloseTo(0.042, 4);

    const release = await releaseOf(1);
    expect(release).toMatchObject({ status: "drafted", attempts: 1, model: "claude-opus-5-5" });
    expect(Number(release.cost_usd)).toBeCloseTo(0.042, 4);
    expect(release.translation.notes).toBe("Conferir o cargo de Magnus Nilsson.");
    expect(release.notified_at).not.toBeNull();

    const [post] = await sql`
      select p.*, m.credit as media_credit, m.source_url as media_source, m.caption as media_caption,
        c.slug as category, pr.handle as author
      from mbs.posts p
      left join mbs.media m on m.id = p.featured_media_id
      left join mbs.categories c on c.id = p.category_id
      left join mbs.profiles pr on pr.id = p.author_id
      where p.id = ${release.post_id}`;
    expect(post).toMatchObject({
      type: "news",
      status: "draft",
      published_at: null,
      is_press_release: true,
      title: "Volvo Cars treina robôs humanoides da Hexagon em Ghent",
      source_name: "Volvo Cars Global",
      source_url: release.original_url,
      credit: "Foto: Volvo Cars / divulgação",
      media_credit: "Foto: Volvo Cars / divulgação",
      media_source: release.original_url,
      media_caption: "Treinamento do robô AEON",
      category: "tecnologia-e-seguranca",
      author: "volvo-cars-global",
    });
    expect(post!.body.content.map((n: { type: string }) => n.type)).toEqual([
      "paragraph",
      "heading",
      "paragraph",
    ]);
    // Unknown tags and models from the model are dropped.
    const tags =
      await sql`select t.slug from mbs.post_tags pt join mbs.tags t on t.id = pt.tag_id where pt.post_id = ${release.post_id}`;
    expect(tags.map((t) => t.slug)).toEqual(["robotica"]);
    const models =
      await sql`select model_id from mbs.post_models where post_id = ${release.post_id}`;
    expect(models.map((m) => m.model_id)).toEqual(["xc60"]);
    // Image files were stored (WebP and AVIF in each size).
    expect([...stored.keys()].some((k) => k.endsWith(".avif"))).toBe(true);
    expect(notices.at(-1)).toEqual([
      {
        releaseId: release.id,
        title: "Volvo Cars treina robôs humanoides da Hexagon em Ghent",
        originalTitle: "Volvo Cars trains Hexagon Robotics’ humanoids for manufacturing",
      },
    ]);

    // The request: cached instructions with the glossary and the site's lists, fallback on.
    const call = calls[0] as {
      model: string;
      system: { text: string; cache_control?: unknown }[];
      fallbacks?: string;
      betas?: string[];
      messages: { content: string }[];
    };
    expect(call.model).toBe("claude-opus-5-5");
    expect(call.fallbacks).toBe("default");
    expect(call.betas).toContain("server-side-fallback-2026-07-01");
    expect(call.system).toHaveLength(2);
    expect(call.system[1]!.cache_control).toEqual({ type: "ephemeral" });
    expect(call.system[1]!.text).toContain("- Pilot Assist → manter");
    expect(call.system[1]!.text).toContain("- plug-in hybrid → híbrido plug-in");
    expect(call.system[1]!.text).toContain("- xc60: XC60");
    expect(call.messages[0]!.content).toContain("Why the human shape?");
  });

  it("records a refusal as an error and does not retry it right away", async () => {
    await readReleases(sql, { openMailbox: async () => memoryMailbox([variant(2)]) });
    const { client } = fakeClient(["refusal"]);
    const result = await translateReleases(sql, deps(client));
    expect(result.stats).toMatchObject({ translated: 0, errors: 1 });
    expect(await releaseOf(2)).toMatchObject({
      status: "error",
      attempts: 1,
      error: "O modelo recusou processar este texto.",
      post_id: null,
    });

    const again = await translateReleases(sql, deps(fakeClient([]).client));
    expect(again.stats).toMatchObject({ translated: 0 });
  });

  it("keeps the draft when an image cannot be fetched, and says so in the notes", async () => {
    await readReleases(sql, { openMailbox: async () => memoryMailbox([variant(3)]) });
    const { client } = fakeClient([translation({ notes: "" })]);
    const result = await translateReleases(
      sql,
      deps(client, {
        fetchImage: async () => {
          throw new Error("HTTP 404");
        },
      }),
    );
    expect(result.stats).toMatchObject({ translated: 1, errors: 0 });
    const release = await releaseOf(3);
    expect(release.status).toBe("drafted");
    expect(release.translation.notes).toMatch(/Imagem 1 .* não foi importada: HTTP 404/);
  });

  it("does nothing without a key, in a dry run or past the daily limit", async () => {
    await readReleases(sql, { openMailbox: async () => memoryMailbox([variant(4)]) });
    const noKey = await translateReleases(sql, deps(fakeClient([]).client, { translate: null }));
    expect(noKey.stats).toMatchObject({
      translated: 0,
      skipped: "ANTHROPIC_API_KEY não configurada",
    });

    const { client, calls } = fakeClient([]);
    const dry = await translateReleases(sql, deps(client), { dryRun: true });
    expect(dry.stats).toMatchObject({ wouldTranslate: 1 });

    const capped = await translateReleases(sql, deps(client, { dailyLimit: 0 }));
    expect(capped.stats).toMatchObject({ skipped: "limite diário de traduções atingido" });

    expect(calls).toHaveLength(0);
    expect((await releaseOf(4)).status).toBe("pending");
  });
});
