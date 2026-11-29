/**
 * Article ↔ topic (plan, section 2: comments live in the forum). Every news
 * story, feature and guide gets a topic once it is published, opened by its
 * author in the "Notícias e matérias" area, and the article links to it (D-85).
 * No server-only import: the publish job and the seed use it too.
 */
import type postgres from "postgres";

import { b, bodyToText, type BodyDoc, slugify } from "../content/body";

import { articlePath, topicPath } from "./paths";

type Sql = postgres.Sql | postgres.TransactionSql;

/** Area of the article topics; "geral" if it was removed. */
export const ARTICLE_CATEGORY = "noticias-e-materias";

const TYPE_WORD: Record<string, string> = { news: "notícia", feature: "matéria", guide: "guia" };

export function articleTopicBody(post: {
  type: string;
  slug: string;
  title: string;
  dek: string | null;
}): BodyDoc {
  const word = TYPE_WORD[post.type] ?? "matéria";
  return b.doc(
    ...(post.dek ? [b.p(post.dek)] : []),
    {
      type: "paragraph",
      content: [
        { type: "text", text: `Leia ${word === "guia" ? "o guia" : `a ${word}`}: ` },
        {
          type: "text",
          text: post.title,
          marks: [{ type: "link", attrs: { href: articlePath(post) } }],
        },
      ],
    },
    b.p(`Comentários sobre ${word === "guia" ? "este guia" : `esta ${word}`} ficam aqui.`),
  );
}

/**
 * Opens the topic of a published post, if it has none. Returns its address, or
 * null when the post is not public, is a page, or already points elsewhere.
 */
export async function ensureArticleTopic(sql: Sql, postId: string): Promise<string | null> {
  const [post] = await sql<
    {
      id: string;
      type: string;
      slug: string;
      title: string;
      dek: string | null;
      author_id: string | null;
      published_at: Date | null;
      forum_topic_url: string | null;
      model_id: string | null;
    }[]
  >`
    select p.id, p.type, p.slug, p.title, p.dek, p.author_id, p.published_at, p.forum_topic_url,
      (select model_id from mbs.post_models m where m.post_id = p.id order by model_id limit 1) as model_id
    from mbs.posts p
    where p.id = ${postId} and p.type in ('news', 'feature', 'guide')
      and (p.status = 'published' or (p.status = 'scheduled' and p.scheduled_for <= now()))`;
  if (!post || post.forum_topic_url) return post?.forum_topic_url ?? null;

  const [existing] = await sql<{ slug: string; number: number }[]>`
    select slug, number from mbs.forum_topics where article_post_id = ${post.id} order by created_at limit 1`;
  let path: string;
  if (existing) {
    path = topicPath(existing);
  } else {
    const [category] = await sql<{ id: string }[]>`
      select id from mbs.forum_categories where slug in (${ARTICLE_CATEGORY}, 'geral') and active
      order by slug = ${ARTICLE_CATEGORY} desc limit 1`;
    if (!category) return null;
    const body = articleTopicBody(post);
    const at = post.published_at ?? new Date();
    const title = post.title.length >= 5 ? post.title.slice(0, 150) : `Discussão: ${post.title}`;
    const [topic] = await sql<{ id: string; slug: string; number: number }[]>`
      insert into mbs.forum_topics (category_id, author_id, last_post_author_id, kind, title, slug, body,
        body_text, model_id, article_post_id, created_at, last_post_at)
      values (${category.id}, ${post.author_id}, ${post.author_id}, 'discussion', ${title}, ${slugify(title)},
        ${sql.json(body as unknown as postgres.JSONValue)}, ${bodyToText(body)}, ${post.model_id}, ${post.id},
        ${at}, ${at})
      returning id, slug, number`;
    path = topicPath(topic!);
    if (post.author_id) {
      await sql`insert into mbs.forum_subscriptions (profile_id, topic_id) values (${post.author_id}, ${topic!.id})
                on conflict do nothing`;
    }
    await sql`
      update mbs.forum_categories c set
        topics_count = (select count(*) from mbs.forum_topics t where t.category_id = c.id and t.status in ('open', 'closed')),
        posts_count = (select count(*) from mbs.forum_topics t where t.category_id = c.id and t.status in ('open', 'closed'))
          + (select count(*) from mbs.forum_posts p join mbs.forum_topics t on t.id = p.topic_id
             where t.category_id = c.id and p.status = 'visible' and t.status in ('open', 'closed')),
        last_post_at = (select max(t.last_post_at) from mbs.forum_topics t
                         where t.category_id = c.id and t.status in ('open', 'closed'))
      where c.id = ${category.id}`;
  }
  await sql`update mbs.posts set forum_topic_url = ${path} where id = ${post.id}`;
  return path;
}
