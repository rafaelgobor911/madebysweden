import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { b, type BodyDoc } from "@/lib/content/body";
import { sendEmail } from "@/lib/email/send";
import { deleteForumCategory, ForumAdminError, saveForumCategory } from "@/lib/admin/forum";
import { ensureArticleTopic } from "@/lib/forum/articles";
import { ForumBodyError } from "@/lib/forum/body";
import { markRead, sendNotifications, unreadCount } from "@/lib/forum/notifications";
import { cleanForumPhotos } from "@/lib/forum/photos";
import type { ForumActor, TopicFormInput } from "@/lib/forum/rules";
import {
  createReply,
  createTopic,
  deleteReply,
  editReply,
  ForumError,
  setFollowing,
  setSolution,
  staffTopic,
  toggleReaction,
} from "@/lib/forum/write";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("forum", () => {
  let sql: postgres.Sql;
  const actors = new Map<string, ForumActor>();
  const category = new Map<string, string>();
  const actor = (handle: string) => actors.get(handle)!;
  const input = (over: Partial<TopicFormInput> = {}): TopicFormInput => ({
    categoryId: category.get("hibridos-t8")!,
    kind: "question",
    title: "Recarga lenta no XC90 T8 depois da revisão",
    modelId: "xc90",
    year: 2018,
    engine: "T8",
    km: 85000,
    eventStartsAt: null,
    eventPlace: null,
    ...over,
  });
  let topicId = "";
  let replyId = "";

  beforeAll(async () => {
    sql = postgres(url!, { max: 3, onnotice: () => {} });
    const people = await sql<{ id: string; handle: string; role: string }[]>`
      select id, handle, role from mbs.profiles
      where handle in ('marina.c', 'tecnico.ricardo', 'joao_eletrico', 'rafa')`;
    for (const p of people) {
      actors.set(p.handle, {
        profileId: p.id,
        handle: p.handle,
        role: p.role as ForumActor["role"],
      });
    }
    for (const c of await sql<
      { id: string; slug: string }[]
    >`select id, slug from mbs.forum_categories`) {
      category.set(c.slug, c.id);
    }
    // Test e-mails for the notification e-mails (seed members have none).
    for (const [handle, email] of [
      ["marina.c", "marina.teste@example.com"],
      ["tecnico.ricardo", "ricardo.teste@example.com"],
      ["joao_eletrico", "joao.teste@example.com"],
    ] as const) {
      await sql`update mbs.profiles set email = ${email} where handle = ${handle}`;
    }
    await sql`delete from mbs.notifications`;
    await sql`delete from mbs.email_outbox`;
  });
  afterAll(async () => {
    await sql.end();
  });

  it("opens a topic: car data, follow, category counts, followers and mentions notified", async () => {
    const joao = actor("joao_eletrico");
    await setFollowing(sql, joao.profileId, { categoryId: category.get("hibridos-t8")! }, true);
    const [before] = await sql<{ topics_count: number }[]>`
      select topics_count from mbs.forum_categories where slug = 'hibridos-t8'`;

    const created = await createTopic(
      sql,
      actor("marina.c"),
      input(),
      b.doc(b.p("Depois da revisão a recarga ficou lenta. @tecnico.ricardo, já viu isso?")),
    );
    topicId = created.id;
    expect(created.number).toBeGreaterThanOrEqual(1100);
    expect(created.path).toBe(
      `/forum/t/recarga-lenta-no-xc90-t8-depois-da-revisao-${created.number}`,
    );

    const [topic] = await sql`
      select model_id, generation_id, year, engine, km, body from mbs.forum_topics where id = ${topicId}`;
    expect(topic).toMatchObject({ model_id: "xc90", year: 2018, engine: "T8", km: 85000 });
    expect(topic!.generation_id).not.toBeNull();
    // the mention became a link to the profile
    expect(JSON.stringify(topic!.body)).toContain('"href":"/u/tecnico.ricardo"');

    const [after] = await sql<{ topics_count: number }[]>`
      select topics_count from mbs.forum_categories where slug = 'hibridos-t8'`;
    expect(after!.topics_count).toBe(before!.topics_count + 1);

    const notes = await sql<{ handle: string; kind: string }[]>`
      select p.handle, n.kind from mbs.notifications n join mbs.profiles p on p.id = n.profile_id
      where n.topic_id = ${topicId} order by p.handle`;
    expect(notes).toEqual([
      { handle: "joao_eletrico", kind: "new_topic" },
      { handle: "tecnico.ricardo", kind: "mention" },
    ]);
    const [follows] = await sql`
      select 1 from mbs.forum_subscriptions where topic_id = ${topicId} and profile_id = ${actor("marina.c").profileId}`;
    expect(follows).toBeDefined();
  });

  it("refuses team-only areas to members and empty texts", async () => {
    await expect(
      createTopic(
        sql,
        actor("marina.c"),
        input({ categoryId: category.get("avisos")!, kind: "discussion" }),
        b.doc(b.p("Oi")),
      ),
    ).rejects.toBeInstanceOf(ForumError);
    await expect(
      createTopic(sql, actor("marina.c"), input(), b.doc(b.p(""))),
    ).rejects.toBeInstanceOf(ForumBodyError);
  });

  it("keeps only the author's own forum photos in a text", async () => {
    const [photo] = await sql<{ id: string }[]>`
      insert into mbs.member_photos (profile_id, kind, storage_key, width, height, variants)
      values (${actor("joao_eletrico").profileId}, 'forum', 'teste/x', 10, 10, '[]') returning id`;
    const { id } = await createReply(sql, actor("marina.c"), topicId, {
      type: "doc",
      content: [b.p("Foto:"), { type: "image", attrs: { mediaId: photo!.id, alt: "" } }],
    });
    const [row] = await sql<{ body: BodyDoc }[]>`select body from mbs.forum_posts where id = ${id}`;
    expect(row!.body.content.map((n) => n.type)).toEqual(["paragraph"]);
    await deleteReply(sql, actor("marina.c"), id);
  });

  it("replies with a quote: followers notified once, the replier follows, counts move", async () => {
    const [first] = await sql<{ id: string }[]>`
      insert into mbs.forum_posts (topic_id, author_id, body, body_text)
      values (${topicId}, ${actor("joao_eletrico").profileId}, ${sql.json(b.doc(b.p("Aqui também.")) as never)}, 'Aqui também.')
      returning id`;
    const reply = await createReply(
      sql,
      actor("tecnico.ricardo"),
      topicId,
      b.doc(b.p("Confira o carregador de bordo. @marina.c")),
      first!.id,
    );
    replyId = reply.id;
    expect(reply.path).toMatch(new RegExp(`#post-${replyId}$`));

    const notes = await sql<{ handle: string; kind: string }[]>`
      select p.handle, n.kind from mbs.notifications n join mbs.profiles p on p.id = n.profile_id
      where n.post_id = ${replyId} order by p.handle`;
    // marina follows the topic and was mentioned: one notification, the mention
    expect(notes).toEqual([{ handle: "marina.c", kind: "mention" }]);

    const [topic] = await sql<{ replies_count: number; last_post_author_id: string }[]>`
      select replies_count, last_post_author_id from mbs.forum_topics where id = ${topicId}`;
    expect(topic!.replies_count).toBe(2);
    expect(topic!.last_post_author_id).toBe(actor("tecnico.ricardo").profileId);
    const [quote] = await sql`select quote_post_id from mbs.forum_posts where id = ${replyId}`;
    expect(quote!.quote_post_id).toBe(first!.id);
  });

  it("toggles reactions and refuses reacting to one's own post", async () => {
    const target = { kind: "post" as const, id: replyId };
    expect(await toggleReaction(sql, actor("marina.c"), target, "useful")).toEqual({
      active: true,
    });
    expect(await toggleReaction(sql, actor("marina.c"), target, "useful")).toEqual({
      active: false,
    });
    await toggleReaction(sql, actor("marina.c"), target, "useful");
    await expect(
      toggleReaction(sql, actor("tecnico.ricardo"), target, "like"),
    ).rejects.toBeInstanceOf(ForumError);
  });

  it("only the asker marks the solution, and its author is notified", async () => {
    await expect(setSolution(sql, actor("joao_eletrico"), topicId, replyId)).rejects.toBeInstanceOf(
      ForumError,
    );
    await setSolution(sql, actor("marina.c"), topicId, replyId);
    const [topic] = await sql`select solution_post_id from mbs.forum_topics where id = ${topicId}`;
    expect(topic!.solution_post_id).toBe(replyId);
    const [note] = await sql`
      select kind from mbs.notifications where post_id = ${replyId} and profile_id = ${actor("tecnico.ricardo").profileId}`;
    expect(note!.kind).toBe("solution");
  });

  it("keeps the edit history and lets only the author or the team edit", async () => {
    await expect(
      editReply(sql, actor("marina.c"), replyId, b.doc(b.p("Mudei o texto de outra pessoa"))),
    ).rejects.toBeInstanceOf(ForumError);
    await editReply(
      sql,
      actor("tecnico.ricardo"),
      replyId,
      b.doc(b.p("Confira o carregador de bordo (OBC).")),
    );
    const [post] =
      await sql`select body_text, edited_at from mbs.forum_posts where id = ${replyId}`;
    expect(post!.body_text).toBe("Confira o carregador de bordo (OBC).");
    expect(post!.edited_at).not.toBeNull();
    const history = await sql`select body from mbs.forum_edits where post_id = ${replyId}`;
    expect(history).toHaveLength(1);
    expect(JSON.stringify(history[0]!.body)).toContain("@marina.c");
  });

  it("closes, then hides a topic: members can't reply, the public stops seeing it", async () => {
    const rafa = actor("rafa");
    await expect(staffTopic(sql, actor("marina.c"), topicId, "close")).rejects.toBeInstanceOf(
      ForumError,
    );
    await staffTopic(sql, rafa, topicId, "close");
    await expect(
      createReply(sql, actor("joao_eletrico"), topicId, b.doc(b.p("E agora?"))),
    ).rejects.toBeInstanceOf(ForumError);
    await createReply(sql, rafa, topicId, b.doc(b.p("Tópico fechado: resolvido.")));

    const audit =
      await sql`select action from mbs.audit_log where entity = 'forum_topic' and entity_id = ${topicId}`;
    expect(audit.map((a) => a.action)).toContain("forum.topic.close");

    await staffTopic(sql, rafa, topicId, "hide");
    const visible = await sql.begin(async (tx) => {
      await tx`set local role anon`;
      return tx`select 1 from mbs.forum_topics where id = ${topicId}`;
    });
    expect(visible).toHaveLength(0);
  });

  it("deleting a reply clears it as the solution and recounts", async () => {
    const created = await createTopic(
      sql,
      actor("marina.c"),
      input({ title: "Outra dúvida sobre o T8" }),
      b.doc(b.p("Texto")),
    );
    const reply = await createReply(
      sql,
      actor("tecnico.ricardo"),
      created.id,
      b.doc(b.p("Resposta")),
    );
    await setSolution(sql, actor("marina.c"), created.id, reply.id);
    await deleteReply(sql, actor("tecnico.ricardo"), reply.id);
    const [topic] =
      await sql`select solution_post_id, replies_count from mbs.forum_topics where id = ${created.id}`;
    expect(topic).toMatchObject({ solution_post_id: null, replies_count: 0 });
  });

  it("opens one topic per published article", async () => {
    const [post] = await sql<{ id: string }[]>`
      insert into mbs.posts (type, status, slug, title, dek, body, body_text, published_at)
      values ('news', 'published', 'teste-topico-da-noticia', 'Notícia de teste do fórum', 'Linha fina.',
        ${sql.json(b.doc(b.p("x")) as never)}, 'x', now())
      returning id`;
    const path = await ensureArticleTopic(sql, post!.id);
    expect(path).toMatch(/^\/forum\/t\/noticia-de-teste-do-forum-\d+$/);
    expect(await ensureArticleTopic(sql, post!.id)).toBe(path);
    const topics = await sql`
      select c.slug from mbs.forum_topics t join mbs.forum_categories c on c.id = t.category_id
      where t.article_post_id = ${post!.id}`;
    expect(topics).toEqual([{ slug: "noticias-e-materias" }]);
    const [linked] = await sql`select forum_topic_url from mbs.posts where id = ${post!.id}`;
    expect(linked!.forum_topic_url).toBe(path);
  });

  it("e-mails notifications once (instant), and a daily digest from 8h", async () => {
    const sent: { to: string; subject: string; text: string }[] = [];
    const deps = {
      send: (tx: postgres.Sql | postgres.TransactionSql, m: Parameters<typeof sendEmail>[1]) => {
        sent.push(m);
        return sendEmail(tx, m, { mailer: null, keepBody: false });
      },
      siteUrl: "https://mbs.example",
      // 07:00 in Brasília: instant e-mails only
      now: () => new Date(Date.now() - (((new Date().getUTCHours() + 21) % 24) - 7) * 3600_000),
    };
    // marina wants instant e-mails; joão wants the daily digest only
    await sql`update mbs.email_preferences set replies = true, daily_digest = false
              where profile_id = ${actor("marina.c").profileId}`;
    await sql`update mbs.email_preferences set replies = false, daily_digest = true
              where profile_id = ${actor("joao_eletrico").profileId}`;
    const fresh = await createTopic(
      sql,
      actor("joao_eletrico"),
      input({ title: "Teste de e-mails do fórum" }),
      b.doc(b.p("Texto")),
    );
    await createReply(
      sql,
      actor("tecnico.ricardo"),
      fresh.id,
      b.doc(b.p("Resposta para @marina.c e o João.")),
    );

    const run1 = await sendNotifications(sql, deps);
    expect(run1.status).toBe("ok");
    const toMarina = sent.filter((m) => m.to === "marina.teste@example.com");
    expect(toMarina).toHaveLength(1);
    expect(toMarina[0]!.text).toContain("https://mbs.example/forum/t/teste-de-e-mails-do-forum-");
    expect(sent.some((m) => m.to === "joao.teste@example.com")).toBe(false);

    const run2 = await sendNotifications(sql, deps);
    expect(run2.stats).toMatchObject({ instant: 0 });

    // 09:00 in Brasília: the digest goes out, once
    const nine = { ...deps, now: () => new Date(deps.now().getTime() + 2 * 3600_000) };
    const run3 = await sendNotifications(sql, nine);
    expect(run3.stats).toMatchObject({ digests: 1 });
    expect(sent.filter((m) => m.to === "joao.teste@example.com")).toHaveLength(1);
    const run4 = await sendNotifications(sql, nine);
    expect(run4.stats).toMatchObject({ digests: 0 });

    // reading clears the badge
    const joao = actor("joao_eletrico").profileId;
    expect(await unreadCount(sql, joao)).toBeGreaterThan(0);
    await markRead(sql, joao, "all");
    expect(await unreadCount(sql, joao)).toBe(0);
  });
  it("drops forum images nobody used after a day, files included", async () => {
    const owner = actor("joao_eletrico").profileId;
    const insert = async (age: string) => {
      const [row] = await sql<{ id: string }[]>`
        insert into mbs.member_photos (profile_id, kind, storage_key, width, height, variants, created_at)
        values (${owner}, 'forum', 'teste/y', 10, 10, ${sql.json([{ w: 480, format: "webp", path: `teste/${age}.webp` }])},
          now() - ${age}::interval)
        returning id`;
      return row!.id;
    };
    const orphan = await insert("2 days");
    const fresh = await insert("1 hour");
    const used = await insert("3 days");
    await createReply(
      sql,
      actor("joao_eletrico"),
      (
        await createTopic(
          sql,
          actor("joao_eletrico"),
          input({ title: "Foto do motor do XC90" }),
          b.doc(b.p("Veja")),
        )
      ).id,
      {
        type: "doc",
        content: [{ type: "image", attrs: { mediaId: used, alt: "Motor" } }],
      },
    );
    const removed: string[] = [];
    const storage = {
      kind: "local" as const,
      put: async () => {},
      remove: async (paths: string[]) => void removed.push(...paths),
    };
    const result = await cleanForumPhotos(sql, storage);
    expect(result.status).toBe("ok");
    const left =
      await sql`select id from mbs.member_photos where id in ${sql([orphan, fresh, used])}`;
    expect(left.map((r) => r.id).sort()).toEqual([fresh, used].sort());
    expect(removed).toContain("teste/2 days.webp");
  });

  it("manages forum areas in the panel: reserved addresses, no deleting areas with topics", async () => {
    const base = {
      id: null,
      sectionId: "comunidade",
      name: "Área de teste",
      slug: "area-de-teste",
      description: null,
      modelIds: ["xc60", "nao-existe"],
      staffOnly: false,
      active: true,
      sortOrder: null,
    };
    await expect(saveForumCategory(sql, { ...base, slug: "busca" }, "test")).rejects.toBeInstanceOf(
      ForumAdminError,
    );
    const id = await saveForumCategory(sql, base, "test");
    const [row] =
      await sql`select model_ids, sort_order from mbs.forum_categories where id = ${id}`;
    expect(row!.model_ids).toEqual(["xc60"]);
    expect(row!.sort_order).toBeGreaterThan(0);
    await deleteForumCategory(sql, id, "test");
    await expect(
      deleteForumCategory(sql, category.get("hibridos-t8")!, "test"),
    ).rejects.toBeInstanceOf(ForumAdminError);
  });
});
