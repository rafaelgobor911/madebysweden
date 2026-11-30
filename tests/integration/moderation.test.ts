import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { b } from "@/lib/content/body";
import {
  approveContent,
  dismissReports,
  hideContent,
  type Moderator,
  openReports,
  reportContent,
  restoreContent,
  revokeSanction,
  sanctionMember,
} from "@/lib/forum/moderation";
import { listNotifications } from "@/lib/forum/notifications";
import type { ForumActor, TopicFormInput } from "@/lib/forum/rules";
import { isBlockedEmail } from "@/lib/forum/spam";
import { activeSanction } from "@/lib/forum/standing";
import {
  createReply,
  createTopic,
  ForumError,
  setFollowing,
  setSolution,
  toggleReaction,
} from "@/lib/forum/write";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("moderation, anti-spam and reputation", () => {
  let sql: postgres.Sql;
  let mod: Moderator;
  const actors = new Map<string, ForumActor>();
  const actor = (h: string) => actors.get(h)!;
  let geral = "";
  let apresentacoes = "";
  const input = (title: string, over: Partial<TopicFormInput> = {}): TopicFormInput => ({
    categoryId: geral,
    kind: "discussion",
    title,
    modelId: null,
    year: null,
    engine: null,
    km: null,
    eventStartsAt: null,
    eventPlace: null,
    ...over,
  });
  const link = (href: string, text = "veja") =>
    b.doc({
      type: "paragraph",
      content: [{ type: "text", text, marks: [{ type: "link", attrs: { href } }] }],
    });
  const asAnon = (fn: (tx: postgres.TransactionSql) => Promise<readonly unknown[]>) =>
    sql.begin(async (tx) => {
      await tx`set local role anon`;
      return fn(tx);
    });

  async function newMember(handle: string) {
    await sql`delete from mbs.profiles where handle = ${handle}`;
    const [row] = await sql<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, onboarded_at, email)
      values (${handle}, ${handle}, 'user', now(), ${`${handle}@example.com`}) returning id`;
    actors.set(handle, { profileId: row!.id, handle, role: "user" });
    return row!.id;
  }

  beforeAll(async () => {
    sql = postgres(url!, { max: 3, onnotice: () => {} });
    for (const p of await sql<{ id: string; handle: string; role: string }[]>`
      select id, handle, role from mbs.profiles where handle in ('marina.c', 'tecnico.ricardo', 'joao_eletrico', 'rafa')`) {
      actors.set(p.handle, {
        profileId: p.id,
        handle: p.handle,
        role: p.role as ForumActor["role"],
      });
    }
    mod = { profileId: actor("rafa").profileId, actor: "staff:rafa@example.com" };
    geral = (
      await sql<{ id: string }[]>`select id from mbs.forum_categories where slug = 'geral'`
    )[0]!.id;
    apresentacoes = (
      await sql<{ id: string }[]>`select id from mbs.forum_categories where slug = 'apresentacoes'`
    )[0]!.id;
    await sql`insert into mbs.app_settings (key, value) values ('forum_review_first_posts', '1')
              on conflict (key) do update set value = '1'`;
    await sql`insert into mbs.app_settings (key, value) values ('forum_first_post_area', '"apresentacoes"')
              on conflict (key) do update set value = excluded.value`;
    await newMember("novato.teste");
    await newMember("outro.novato");
  });
  afterAll(async () => {
    await sql`delete from mbs.profiles where handle in ('novato.teste', 'outro.novato')`;
    await sql.end();
  });

  it("starts a new member with an introduction, held until the team approves it, then notifies", async () => {
    await setFollowing(sql, actor("joao_eletrico").profileId, { categoryId: apresentacoes }, true);
    // before the introduction is approved: no topics elsewhere, no replies (D-100)
    await expect(
      createTopic(
        sql,
        actor("novato.teste"),
        input("Tópico fora da apresentação"),
        b.doc(b.p("oi")),
      ),
    ).rejects.toThrow(/apresente-se na área Apresentações/);
    const [erad] = await sql<{ id: string }[]>`select id from mbs.forum_topics where number = 1042`;
    await expect(
      createReply(sql, actor("novato.teste"), erad!.id, b.doc(b.p("oi"))),
    ).rejects.toThrow(/apresente-se/);
    const first = await createTopic(
      sql,
      actor("novato.teste"),
      input("Meu primeiro tópico no fórum", { categoryId: apresentacoes }),
      b.doc(b.p("Olá a todos, cheguei agora com um V40.")),
    );
    expect(first.pending).toBe(true);
    expect(
      await asAnon((tx) => tx`select 1 from mbs.forum_topics where id = ${first.id}`),
    ).toHaveLength(0);
    const [held] =
      await sql`select status, held_reason from mbs.forum_topics where id = ${first.id}`;
    expect(held).toEqual({ status: "pending", held_reason: "first_post" });
    // followers hear nothing while it waits
    const [{ n: before }] =
      (await sql`select count(*)::int as n from mbs.notifications where topic_id = ${first.id}`) as [
        { n: number },
      ];
    expect(before).toBe(0);
    // no replies to a pending topic, not even from the team
    await expect(
      createReply(sql, actor("marina.c"), first.id, b.doc(b.p("Oi"))),
    ).rejects.toBeInstanceOf(ForumError);

    await approveContent(sql, mod, { kind: "topic", id: first.id });
    expect(
      await asAnon((tx) => tx`select 1 from mbs.forum_topics where id = ${first.id}`),
    ).toHaveLength(1);
    const notes = await sql<{ kind: string; handle: string }[]>`
      select n.kind, p.handle from mbs.notifications n join mbs.profiles p on p.id = n.profile_id
      where n.topic_id = ${first.id} order by n.kind`;
    expect(notes).toEqual([
      { kind: "approved", handle: "novato.teste" },
      { kind: "new_topic", handle: "joao_eletrico" },
    ]);

    // the second post goes straight out
    const reply = await createReply(sql, actor("novato.teste"), first.id, b.doc(b.p("Obrigado!")));
    expect(reply.pending).toBe(false);
  });

  it("refuses blocked terms and domains, holds review terms, and limits level 0", async () => {
    await sql`insert into mbs.blocked_terms (term, action) values ('ganhe dinheiro', 'block'), ('renda extra', 'review')
              on conflict (term) do update set action = excluded.action`;
    await sql`insert into mbs.blocked_domains (domain) values ('spam.example') on conflict do nothing`;
    const marina = actor("marina.c");
    await expect(
      createTopic(sql, marina, input("Ganhe dinheiro com o seu Volvo"), b.doc(b.p("texto"))),
    ).rejects.toThrow(/termo/);
    const held = await createTopic(
      sql,
      marina,
      input("Sobre renda extra e carros"),
      b.doc(b.p("Pergunta honesta.")),
    );
    expect(held.pending).toBe(true);
    const [h] = await sql`select held_reason from mbs.forum_topics where id = ${held.id}`;
    expect(h!.held_reason).toBe("term");

    await sql`update mbs.profiles set reputation = 0 where id = ${marina.profileId}`;
    const topic = held.id;
    await approveContent(sql, mod, { kind: "topic", id: topic });
    await expect(
      createReply(sql, marina, topic, link("https://youtube.com/watch?v=1")),
    ).rejects.toThrow(/Amaciando/);
    await expect(
      createReply(sql, marina, topic, link("https://go.spam.example/x")),
    ).rejects.toThrow(/bloqueado/);
    expect((await createReply(sql, marina, topic, link("/forum/t/1042"))).pending).toBe(false);
    await sql`update mbs.profiles set reputation = 3 where id = ${marina.profileId}`;
    expect(
      (await createReply(sql, marina, topic, link("https://youtube.com/watch?v=1"))).pending,
    ).toBe(false);
    // back to the points her events give
    await sql`update mbs.profiles set reputation = coalesce(
      (select sum(points) from mbs.reputation_events where profile_id = ${marina.profileId}), 0)
      where id = ${marina.profileId}`;
  });

  it("holds a post after three reports and lets the team dismiss or hide it", async () => {
    const t = await createTopic(
      sql,
      actor("tecnico.ricardo"),
      input("Tópico que será denunciado"),
      b.doc(b.p("Texto.")),
    );
    const reporters = ["marina.c", "joao_eletrico", "novato.teste"];
    await reportContent(
      sql,
      actor(reporters[0]!),
      { kind: "topic", id: t.id },
      "spam",
      "Propaganda",
    );
    await expect(
      reportContent(sql, actor(reporters[0]!), { kind: "topic", id: t.id }, "spam", null),
    ).rejects.toThrow(/já denunciou/);
    await expect(
      reportContent(sql, actor("tecnico.ricardo"), { kind: "topic", id: t.id }, "spam", null),
    ).rejects.toThrow(/a si mesmo/);
    await reportContent(sql, actor(reporters[1]!), { kind: "topic", id: t.id }, "offensive", null);
    const third = await reportContent(
      sql,
      actor(reporters[2]!),
      { kind: "topic", id: t.id },
      "spam",
      null,
    );
    expect(third.held).toBe(true);
    const [held] = await sql`select status, held_reason from mbs.forum_topics where id = ${t.id}`;
    expect(held).toEqual({ status: "pending", held_reason: "reports" });
    const group = (await openReports(sql)).find((g) => g.id === t.id);
    expect(group).toMatchObject({ count: 3, details: ["Propaganda"], status: "pending" });

    await dismissReports(sql, mod, { kind: "topic", id: t.id });
    const [back] = await sql`select status from mbs.forum_topics where id = ${t.id}`;
    expect(back!.status).toBe("open");
    const [{ open }] =
      (await sql`select count(*)::int as open from mbs.reports where target_id = ${t.id} and status = 'open'`) as [
        { open: number },
      ];
    expect(open).toBe(0);

    await hideContent(sql, mod, { kind: "topic", id: t.id }, "Teste de ocultar");
    const [hidden] = await sql`select status from mbs.forum_topics where id = ${t.id}`;
    expect(hidden!.status).toBe("hidden");
    const notes = await listNotifications(sql as never, actor("tecnico.ricardo").profileId);
    const notice = notes.find((n) => n.kind === "moderation");
    expect(notice?.excerpt).toMatch(
      /ocultou o tópico "Tópico que será denunciado"\. Motivo: Teste de ocultar/,
    );
    expect(notice?.path).toBe("/regras-do-forum");
    await restoreContent(sql, mod, { kind: "topic", id: t.id });
    const [restored] = await sql`select status from mbs.forum_topics where id = ${t.id}`;
    expect(restored!.status).toBe("open");
  });

  it("suspends, bans and revokes; the team can't be sanctioned", async () => {
    const novato = actor("novato.teste");
    const [topic] = await sql<
      { id: string }[]
    >`select id from mbs.forum_topics where number = 1042`;
    await sanctionMember(sql, mod, novato.profileId, {
      kind: "suspension",
      reason: "Grosseria repetida",
      days: 3,
    });
    expect((await activeSanction(sql, novato.profileId))?.kind).toBe("suspension");
    await expect(createReply(sql, novato, topic!.id, b.doc(b.p("oi")))).rejects.toThrow(
      /suspensa até/,
    );
    await expect(
      toggleReaction(sql, novato, { kind: "topic", id: topic!.id }, "like"),
    ).rejects.toThrow(/suspensa/);
    const [s] = await sql<{ id: number }[]>`
      select id from mbs.member_sanctions where profile_id = ${novato.profileId} and revoked_at is null`;
    await revokeSanction(sql, mod, Number(s!.id));
    expect(await activeSanction(sql, novato.profileId)).toBeNull();

    // a spam account: banned, with everything hidden
    const outro = actor("outro.novato");
    const spam = await createTopic(
      sql,
      outro,
      input("Tópico de spam para ocultar", { categoryId: apresentacoes }),
      b.doc(b.p("spam")),
    );
    await sanctionMember(sql, mod, outro.profileId, {
      kind: "ban",
      reason: "Conta de spam",
      hideAll: true,
    });
    const [gone] = await sql`select status from mbs.forum_topics where id = ${spam.id}`;
    expect(gone!.status).toBe("hidden");
    await expect(createReply(sql, outro, topic!.id, b.doc(b.p("x")))).rejects.toThrow(/banida/);

    await expect(
      sanctionMember(sql, mod, actor("rafa").profileId, { kind: "warning", reason: "teste" }),
    ).rejects.toThrow(/equipe/);
  });

  it("gives points for 'útil' and accepted solutions, and takes them back", async () => {
    const author = actor("joao_eletrico");
    const helper = actor("tecnico.ricardo");
    const points = async (id: string) =>
      (await sql<{ r: number }[]>`select reputation as r from mbs.profiles where id = ${id}`)[0]!.r;
    const q = await createTopic(
      sql,
      author,
      input("Pergunta para testar pontos", { kind: "question" }),
      b.doc(b.p("?")),
    );
    const r1 = await createReply(sql, helper, q.id, b.doc(b.p("Resposta 1")));
    const r2 = await createReply(sql, actor("marina.c"), q.id, b.doc(b.p("Resposta 2")));
    const start = await points(helper.profileId);

    await toggleReaction(sql, author, { kind: "post", id: r1.id }, "useful");
    expect(await points(helper.profileId)).toBe(start + 1);
    await toggleReaction(sql, author, { kind: "post", id: r1.id }, "useful");
    expect(await points(helper.profileId)).toBe(start);
    await toggleReaction(sql, author, { kind: "post", id: r1.id }, "like");
    expect(await points(helper.profileId)).toBe(start);

    await setSolution(sql, author, q.id, r1.id);
    expect(await points(helper.profileId)).toBe(start + 5);
    const marinaBefore = await points(actor("marina.c").profileId);
    await setSolution(sql, author, q.id, r2.id);
    expect(await points(helper.profileId)).toBe(start);
    expect(await points(actor("marina.c").profileId)).toBe(marinaBefore + 5);
    await hideContent(sql, mod, { kind: "post", id: r2.id }, "teste");
    expect(await points(actor("marina.c").profileId)).toBe(marinaBefore);
  });

  it("refuses disposable and blocked e-mail domains at sign-up", async () => {
    await sql`insert into mbs.blocked_domains (domain) values ('spam.example') on conflict do nothing`;
    expect(await isBlockedEmail(sql, "alguem@mailinator.com")).toBe(true);
    expect(await isBlockedEmail(sql, "alguem@sub.yopmail.com")).toBe(true);
    expect(await isBlockedEmail(sql, "alguem@spam.example")).toBe(true);
    expect(await isBlockedEmail(sql, "alguem@gmail.com")).toBe(false);
  });
});
