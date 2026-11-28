import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { postFormSchema } from "@/lib/admin/post-form";
import {
  createPost,
  deleteDraft,
  getAdminPost,
  restoreRevision,
  savePost,
} from "@/lib/admin/posts";

const url = process.env.TEST_DATABASE_URL;

const form = (over: Record<string, unknown> = {}) =>
  postFormSchema.parse({
    action: "save",
    type: "feature",
    title: "Teste de matéria",
    slug: "",
    dek: "",
    body: JSON.stringify({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Primeiro texto" }] }],
    }),
    categoryId: "",
    tagIds: [],
    modelIds: ["xc60"],
    featuredMediaId: "",
    socialMediaId: "",
    seoTitle: "",
    seoDescription: "",
    credit: "",
    sourceName: "",
    sourceUrl: "",
    isPressRelease: false,
    featured: false,
    appliesModels: "",
    appliesYears: "",
    appliesEngines: "",
    reviewedAt: "",
    scheduledFor: "",
    ...over,
  });

describe.skipIf(!url)("admin posts", () => {
  let sql: postgres.Sql;
  let editor: { profileId: string; actor: string };
  const created: string[] = [];
  const track = async (p: Promise<string>) => {
    const id = await p;
    created.push(id);
    return id;
  };
  beforeAll(async () => {
    sql = postgres(url!, { max: 3, onnotice: () => {} });
    const [p] = await sql<{ id: string }[]>`select id from mbs.profiles where handle = 'rafa'`;
    editor = { profileId: p!.id, actor: "staff:test" };
  });
  // The suite shares one database: leave nothing behind for the other files.
  afterAll(async () => {
    await sql`delete from mbs.posts where id in ${sql(created)}`;
    await sql`delete from mbs.redirects where from_path = '/noticias/endereco-antigo'`;
    await sql.end();
  });

  const anonSees = async (id: string) =>
    (
      await sql.begin(async (tx) => {
        await tx`set local role anon`;
        return tx`select id from mbs.posts where id = ${id}`;
      })
    ).length === 1;

  it("creates a draft, saves revisions and publishes", async () => {
    const id = await track(
      createPost(sql, {
        type: "feature",
        authorId: editor.profileId,
        actor: editor.actor,
      }),
    );
    expect(await anonSees(id)).toBe(false);

    const saved = await savePost(sql, id, form(), editor);
    expect(saved).toMatchObject({
      status: "draft",
      slug: "teste-de-materia",
      path: "/materias/teste-de-materia",
    });
    expect(await anonSees(id)).toBe(false);

    await savePost(sql, id, form({ action: "publish" }), editor);
    expect(await anonSees(id)).toBe(true);

    const post = await getAdminPost(sql, id);
    expect(post?.status).toBe("published");
    expect(post?.modelIds).toEqual(["xc60"]);
    expect(post?.revisions.map((r) => r.version)).toEqual([1]);

    // Same text: no new revision. New text: one more.
    await savePost(sql, id, form({ action: "publish" }), editor);
    expect((await getAdminPost(sql, id))?.revisions).toHaveLength(1);
    await savePost(
      sql,
      id,
      form({ action: "publish", title: "Teste de matéria revisado" }),
      editor,
    );
    expect((await getAdminPost(sql, id))?.revisions.map((r) => r.version)).toEqual([2, 1]);

    await restoreRevision(sql, id, 1, editor);
    const restored = await getAdminPost(sql, id);
    expect(restored?.title).toBe("Teste de matéria");
    expect(restored?.revisions[0]?.version).toBe(3);
  });

  it("leaves a redirect when a public address changes", async () => {
    const id = await track(
      createPost(sql, {
        type: "news",
        authorId: editor.profileId,
        actor: editor.actor,
      }),
    );
    await savePost(
      sql,
      id,
      form({ action: "publish", type: "news", title: "Endereço antigo" }),
      editor,
    );
    await savePost(
      sql,
      id,
      form({ action: "publish", type: "feature", title: "Endereço antigo", slug: "endereco-novo" }),
      editor,
    );
    const [r] = await sql<
      { to_path: string }[]
    >`select to_path from mbs.redirects where from_path = '/noticias/endereco-antigo'`;
    expect(r?.to_path).toBe("/materias/endereco-novo");
  });

  it("keeps slugs unique within a type", async () => {
    const a = await track(
      createPost(sql, {
        type: "guide",
        authorId: editor.profileId,
        actor: editor.actor,
      }),
    );
    const b = await track(
      createPost(sql, {
        type: "guide",
        authorId: editor.profileId,
        actor: editor.actor,
      }),
    );
    await savePost(sql, a, form({ type: "guide", title: "Mesmo título" }), editor);
    const second = await savePost(sql, b, form({ type: "guide", title: "Mesmo título" }), editor);
    expect(second.slug).toBe("mesmo-titulo-2");
  });

  it("schedules: hidden before the time, public after", async () => {
    const id = await track(
      createPost(sql, {
        type: "feature",
        authorId: editor.profileId,
        actor: editor.actor,
      }),
    );
    const saved = await savePost(
      sql,
      id,
      form({ action: "schedule", title: "Agendada", scheduledFor: "2099-01-01T09:00" }),
      editor,
    );
    expect(saved.status).toBe("scheduled");
    expect(await anonSees(id)).toBe(false);
    await sql`update mbs.posts set scheduled_for = now() - interval '1 minute' where id = ${id}`;
    expect(await anonSees(id)).toBe(true);
  });

  it("deletes only drafts that were never published", async () => {
    const id = await track(
      createPost(sql, {
        type: "news",
        authorId: editor.profileId,
        actor: editor.actor,
      }),
    );
    await savePost(
      sql,
      id,
      form({ type: "news", title: "Vai e volta", action: "publish" }),
      editor,
    );
    await savePost(
      sql,
      id,
      form({ type: "news", title: "Vai e volta", action: "unpublish" }),
      editor,
    );
    await expect(deleteDraft(sql, id, editor.actor)).rejects.toThrow(/nunca foram publicados/);
    const draft = await track(
      createPost(sql, {
        type: "news",
        authorId: editor.profileId,
        actor: editor.actor,
      }),
    );
    expect(await deleteDraft(sql, draft, editor.actor)).toBe(true);
  });
});

describe.skipIf(!url)("profiles", () => {
  it("creates one profile even when two requests race on the first login", async () => {
    const { ensureProfile } = await import("@/lib/admin/profiles");
    const sql = postgres(url!, { max: 4, onnotice: () => {} });
    try {
      const email = `corrida.${Date.now()}@example.com`;
      const [a, b] = await Promise.all([
        ensureProfile(sql, { email, authUserId: null }),
        ensureProfile(sql, { email, authUserId: null }),
      ]);
      expect(a.id).toBe(b.id);
      await sql`delete from mbs.profiles where email = ${email}`;
    } finally {
      await sql.end();
    }
  });
});
