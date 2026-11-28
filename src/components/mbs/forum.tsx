import { cn } from "cn";
import { Eye, Lightbulb, MessageSquare, Pin, ThumbsUp } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { type ForumCategory, KIND_LABEL, type Post, type TopicSummary } from "@/lib/sample/forum";

import { Avatar, GarageBadge, SolvedBadge } from "./bits";

export const topicHref = (t: { slug: string }) => `/forum/t/${t.slug}`;

/** Topic in a list: title, area, author with their car, replies in large figures. */
export function TopicRow({ topic, showKind = true }: { topic: TopicSummary; showKind?: boolean }) {
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-4 border-t border-border py-4">
      <div className="grid min-w-0 gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          {topic.pinned && (
            <span className="inline-flex items-center gap-1 text-[0.8125rem] font-bold">
              <Pin className="size-3.5" aria-hidden />
              Fixado
            </span>
          )}
          {showKind && topic.kind !== "discussao" && (
            <span className="text-label font-bold text-muted-foreground uppercase">
              {KIND_LABEL[topic.kind]}
            </span>
          )}
          {topic.solved && <SolvedBadge />}
        </div>
        <h3 className="text-heading">
          <Link href={topicHref(topic)} className="hover:text-primary">
            {topic.title}
          </Link>
        </h3>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-muted-foreground">
          <span>{topic.area}</span>
          <span aria-hidden>·</span>
          <span>{topic.author}</span>
          <GarageBadge car={topic.garage} />
          <span aria-hidden>·</span>
          <span>{topic.lastActivity}</span>
        </p>
      </div>
      <p className="grid justify-items-end leading-none">
        <strong className="text-[1.75rem] font-extrabold tracking-[-0.03em] tabular-nums">
          {topic.replies}
        </strong>
        <span className="mt-1 text-[0.75rem] text-muted-foreground">respostas</span>
      </p>
    </li>
  );
}

/** Category in the forum index. */
export function CategoryRow({ category }: { category: ForumCategory }) {
  return (
    <li className="grid gap-1 border-t border-border py-4 md:grid-cols-[1fr_8rem_8rem_16rem] md:items-center md:gap-6">
      <div className="grid gap-0.5">
        <h3 className="text-heading">
          <Link href={`/forum/${category.slug}`} className="hover:text-primary">
            {category.name}
          </Link>
        </h3>
        {category.description && (
          <p className="text-meta text-muted-foreground">{category.description}</p>
        )}
      </div>
      <p className="text-meta text-muted-foreground tabular-nums md:text-right">
        <span className="font-bold text-foreground">{category.topics.toLocaleString("pt-BR")}</span>{" "}
        tópicos
      </p>
      <p className="hidden text-meta text-muted-foreground tabular-nums md:block md:text-right">
        <span className="font-bold text-foreground">{category.posts.toLocaleString("pt-BR")}</span>{" "}
        posts
      </p>
      <p className="truncate text-meta text-muted-foreground">
        {category.last ? (
          <>
            {category.last.title} · {category.last.when}
          </>
        ) : (
          "Sem atividade recente"
        )}
      </p>
    </li>
  );
}

/** A post in a topic: author with car and reputation, body, reactions. */
export function PostCard({ post, first = false }: { post: Post; first?: boolean }) {
  return (
    <article
      id={post.id}
      className={cn(
        "grid gap-4 border-t border-border py-6 sm:grid-cols-[11rem_1fr] sm:gap-8",
        post.solution && "border-l-4 border-l-primary bg-pine-soft/60 px-4 sm:px-6",
      )}
    >
      <header className="flex items-start gap-3 sm:flex-col sm:gap-2">
        <Avatar name={post.name} />
        <div className="grid gap-1">
          <Link href={`/u/${post.author}`} className="font-bold hover:text-primary">
            {post.author}
          </Link>
          <GarageBadge car={post.garage} />
          <p className="text-[0.8125rem] text-muted-foreground">
            {post.reputation} pontos · desde {post.joined}
          </p>
        </div>
      </header>
      <div className="grid min-w-0 gap-4">
        <div className="flex flex-wrap items-center gap-2 text-meta text-muted-foreground">
          {post.solution && <SolvedBadge />}
          {post.solution && (
            <span className="font-bold text-primary">Solução aceita pelo autor</span>
          )}
          <span>{post.when}</span>
          {first && <span>· Tópico</span>}
        </div>
        {post.quote && (
          <blockquote className="border-l-4 border-border bg-granite px-4 py-2 text-meta">
            <p className="font-bold">{post.quote.author} escreveu:</p>
            <p>{post.quote.text}</p>
          </blockquote>
        )}
        <div className="grid max-w-[40rem] gap-3 text-[1.0625rem] leading-relaxed">
          {post.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <ReactionButton icon={ThumbsUp} label="Curtir" count={post.likes} />
          <ReactionButton icon={Lightbulb} label="Útil" count={post.useful} />
          <Button variant="ghost" size="sm">
            Responder
          </Button>
        </div>
      </div>
    </article>
  );
}

function ReactionButton({
  icon: Icon,
  label,
  count,
}: {
  icon: typeof ThumbsUp;
  label: string;
  count: number;
}) {
  return (
    <Button variant="outline" size="sm" className="border border-border">
      <Icon aria-hidden />
      <span>{label}</span> <span className="tabular-nums">{count}</span>
    </Button>
  );
}

/** Reply box (visual in Phase 1; the editor with images, mentions and drafts is Phase 5). */
export function Composer() {
  return (
    <form className="grid gap-3 border-2 border-foreground p-4" aria-labelledby="composer-title">
      <h2 id="composer-title" className="text-heading">
        Sua resposta
      </h2>
      <div
        className="flex flex-wrap gap-1 border-b border-border pb-2 text-sm font-bold"
        aria-hidden
      >
        {["N", "I", "Link", "Citar", "Imagem", "@"].map((t) => (
          <span
            key={t}
            className="inline-flex h-9 min-w-9 items-center justify-center px-2 text-muted-foreground"
          >
            {t}
          </span>
        ))}
      </div>
      <label htmlFor="composer-body" className="sr-only">
        Texto da resposta
      </label>
      <Textarea
        id="composer-body"
        placeholder="Escreva com calma. Fotos ajudam muito em dúvidas técnicas."
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-meta text-muted-foreground">Rascunho salvo automaticamente.</p>
        <Button type="button">Publicar resposta</Button>
      </div>
    </form>
  );
}

export function TopicStats({ replies, views }: { replies: number; views: number }) {
  return (
    <p className="flex gap-4 text-meta text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <MessageSquare className="size-4" aria-hidden /> {replies} respostas
      </span>
      <span className="inline-flex items-center gap-1">
        <Eye className="size-4" aria-hidden /> {views.toLocaleString("pt-BR")} visualizações
      </span>
    </p>
  );
}
