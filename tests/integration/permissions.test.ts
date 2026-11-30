import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type Area, canAccess } from "@/lib/admin/access";
import { b } from "@/lib/content/body";
import { reportContent } from "@/lib/forum/moderation";
import type { ForumActor, TopicFormInput } from "@/lib/forum/rules";
import {
  createReply,
  createTopic,
  deleteReply,
  editReply,
  editTopic,
  ForumError,
  setFollowing,
  setSolution,
  staffTopic,
  toggleReaction,
} from "@/lib/forum/write";
import { sellerGate } from "@/lib/parts/write";

// What a regular member can do once their introduction is approved (D-100):
// the whole forum and the classifieds, except the team-only area, other people's
// posts and the team's tools. The first level only limits links, images and pace.

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("an approved regular member", () => {
  let sql: postgres.Sql;
  let member: ForumActor;
  const ids = { geral: "", avisos: "", othersTopic: "", othersReply: "" };
  const input = (categoryId: string, title: string): TopicFormInput => ({
    categoryId,
    kind: "discussion",
    title,
    modelId: null,
    year: null,
    engine: null,
    km: null,
    eventStartsAt: null,
    eventPlace: null,
  });
  const text = (t: string) => b.doc(b.p(t));
  const link = (href: string) =>
    b.doc({
      type: "paragraph",
      content: [{ type: "text", text: "veja", marks: [{ type: "link", attrs: { href } }] }],
    });

  beforeAll(async () => {
    sql = postgres(url!, { max: 2, onnotice: () => {} });
    await sql`insert into mbs.app_settings (key, value) values ('forum_review_first_posts', '1')
              on conflict (key) do update set value = '1'`;
    await sql`insert into mbs.app_settings (key, value) values ('forum_first_post_area', '"apresentacoes"')
              on conflict (key) do update set value = excluded.value`;
    await sql`delete from mbs.profiles where handle = 'membro.aprovado'`;
    const [row] = await sql<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, onboarded_at, email)
      values ('membro.aprovado', 'Membro Aprovado', 'user', now(), 'membro.aprovado@example.com')
      returning id`;
    member = { profileId: row!.id, handle: "membro.aprovado", role: "user" };
    // the introduction, already approved by the team
    await sql`
      insert into mbs.forum_topics (category_id, author_id, last_post_author_id, kind, title, slug, body, body_text, status)
      select id, ${row!.id}, ${row!.id}, 'discussion', 'Olá, cheguei', 'ola-cheguei', ${sql.json(text("Olá") as never)}, 'Olá', 'open'
      from mbs.forum_categories where slug = 'apresentacoes'`;
    const cat = async (slug: string) =>
      (await sql<{ id: string }[]>`select id from mbs.forum_categories where slug = ${slug}`)[0]!
        .id;
    ids.geral = await cat("geral");
    ids.avisos = await cat("avisos");
    const [other] = await sql<{ topic: string; post: string }[]>`
      select t.id as topic, p.id as post from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
      where t.status = 'open' and p.status = 'visible' and t.author_id <> ${row!.id} and p.author_id <> ${row!.id}
      limit 1`;
    ids.othersTopic = other!.topic;
    ids.othersReply = other!.post;
  });

  afterAll(async () => {
    await sql`delete from mbs.profiles where handle = 'membro.aprovado'`;
    await sql.end();
  });

  it("posts anywhere but the team-only area, straight to the forum (no review)", async () => {
    const topic = await createTopic(
      sql,
      member,
      input(ids.geral, "Minha primeira dúvida"),
      text("Oi!"),
    );
    expect(topic.pending).toBe(false);
    const reply = await createReply(sql, member, ids.othersTopic, text("Também tenho isso."));
    expect(reply.pending).toBe(false);
    await expect(
      createTopic(sql, member, input(ids.avisos, "Aviso que não é da equipe"), text("x")),
    ).rejects.toThrow(ForumError);
  });

  it("reacts, follows, marks the solution of their own topic and reports", async () => {
    expect(
      (await toggleReaction(sql, member, { kind: "topic", id: ids.othersTopic }, "useful")).active,
    ).toBe(true);
    await setFollowing(sql, member.profileId, { topicId: ids.othersTopic }, true);
    const mine = await createTopic(
      sql,
      member,
      { ...input(ids.geral, "Pergunta com solução"), kind: "question" },
      text("?"),
    );
    const [answer] = await sql<{ id: string }[]>`
      insert into mbs.forum_posts (topic_id, author_id, body, body_text)
      select ${mine.id}, author_id, body, body_text from mbs.forum_posts where id = ${ids.othersReply}
      returning id`;
    await expect(setSolution(sql, member, mine.id, answer!.id)).resolves.toBeTruthy();
    await expect(
      reportContent(sql, member, { kind: "post", id: ids.othersReply }, "spam", null),
    ).resolves.toBeTruthy();
  });

  it("never edits, deletes or decides on other people's posts, nor uses the team's tools", async () => {
    await expect(editReply(sql, member, ids.othersReply, text("mudei"))).rejects.toThrow(
      ForumError,
    );
    await expect(deleteReply(sql, member, ids.othersReply)).rejects.toThrow(ForumError);
    await expect(
      editTopic(sql, member, ids.othersTopic, input(ids.geral, "Título trocado"), text("x")),
    ).rejects.toThrow(ForumError);
    await expect(setSolution(sql, member, ids.othersTopic, ids.othersReply)).rejects.toThrow(
      ForumError,
    );
    await expect(staffTopic(sql, member, ids.othersTopic, "pin")).rejects.toThrow(/equipe/);
    // no area of the admin panel (moderation included) is open to a regular member
    const areas: Area[] = [
      "dashboard",
      "content",
      "media",
      "catalog",
      "moderation",
      "settings",
      "users",
    ];
    for (const area of areas) expect(canAccess("user", area)).toBe(false);
  });

  it("sells parts; links to other sites open at the second level (3 points)", async () => {
    await expect(sellerGate(sql, member)).resolves.toBeTruthy();
    await expect(
      createReply(sql, member, ids.othersTopic, link("https://youtube.com/watch?v=1")),
    ).rejects.toThrow(/Amaciando/);
    await sql`update mbs.profiles set reputation = 3 where id = ${member.profileId}`;
    const ok = await createReply(
      sql,
      member,
      ids.othersTopic,
      link("https://youtube.com/watch?v=1"),
    );
    expect(ok.pending).toBe(false);
  });
});
