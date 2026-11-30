import { cn } from "cn";
import { CalendarDays, Eye, MapPin, MessageSquare, Pin } from "lucide-react";
import Link from "next/link";

import { MemberImage } from "@/components/account/photo";
import { formatDateTime, formatRelative } from "@/lib/content/format";
import {
  type CategoryRow as Category,
  type ForumAuthor,
  KIND_LABEL,
  type TopicListItem,
} from "@/lib/forum/queries";

import { Avatar, GarageBadge, SolvedBadge } from "./bits";

/** Topic in a list: title, area, author with their car, replies in large figures. */
export function TopicRow({
  topic,
  showKind = true,
  showCategory = true,
  now,
}: {
  topic: TopicListItem;
  showKind?: boolean;
  showCategory?: boolean;
  /** Reference for "há 5 min" (static pages pass a fixed date). */
  now?: Date;
}) {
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
          {showKind && topic.kind !== "discussion" && (
            <span className="text-label font-bold text-muted-foreground uppercase">
              {KIND_LABEL[topic.kind]}
            </span>
          )}
          {topic.solved && <SolvedBadge />}
          {topic.status === "closed" && (
            <span className="text-[0.8125rem] font-bold text-muted-foreground">Fechado</span>
          )}
        </div>
        <h3 className="text-heading">
          <Link href={topic.path} className="hover:text-primary">
            {topic.title}
          </Link>
        </h3>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-muted-foreground">
          {showCategory && (
            <>
              <Link href={`/forum/${topic.category.slug}`} className="hover:text-primary">
                {topic.category.name}
              </Link>
              <span aria-hidden>·</span>
            </>
          )}
          <span>{topic.author ? topic.author.handle : "usuário removido"}</span>
          {topic.author?.car && <GarageBadge car={topic.author.car} />}
          <span aria-hidden>·</span>
          <span>{formatRelative(topic.lastPostAt, now)}</span>
        </p>
      </div>
      <p className="grid justify-items-end leading-none">
        <strong className="text-[1.75rem] font-extrabold tracking-[-0.03em] tabular-nums">
          {topic.repliesCount}
        </strong>
        <span className="mt-1 text-[0.75rem] text-muted-foreground">
          {topic.repliesCount === 1 ? "resposta" : "respostas"}
        </span>
      </p>
    </li>
  );
}

/** Category in the forum index. */
export function CategoryRow({ category }: { category: Category }) {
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
        <span className="font-bold text-foreground">
          {category.topicsCount.toLocaleString("pt-BR")}
        </span>{" "}
        {category.topicsCount === 1 ? "tópico" : "tópicos"}
      </p>
      <p className="hidden text-meta text-muted-foreground tabular-nums md:block md:text-right">
        <span className="font-bold text-foreground">
          {category.postsCount.toLocaleString("pt-BR")}
        </span>{" "}
        posts
      </p>
      <p className="truncate text-meta text-muted-foreground">
        {category.lastTopic && category.lastPostAt ? (
          <>
            <Link href={category.lastTopic.path} className="hover:text-primary">
              {category.lastTopic.title}
            </Link>{" "}
            · {formatRelative(category.lastPostAt)}
          </>
        ) : (
          "Ainda sem tópicos"
        )}
      </p>
    </li>
  );
}

/** Author column of a post: photo, handle, the main car, member since. */
export function PostAuthor({ author }: { author: ForumAuthor | null }) {
  if (!author) {
    return (
      <header className="flex items-start gap-3 sm:flex-col sm:gap-2">
        <Avatar name="?" />
        <p className="font-bold text-muted-foreground">usuário removido</p>
      </header>
    );
  }
  return (
    <header className="flex items-start gap-3 sm:flex-col sm:gap-2">
      {author.avatar ? (
        <MemberImage
          photo={author.avatar}
          alt=""
          sizes="44px"
          className="size-11 rounded-full object-cover"
        />
      ) : (
        <Avatar name={author.name} />
      )}
      <div className="grid gap-1">
        <Link href={`/u/${author.handle}`} className="font-bold hover:text-primary">
          {author.handle}
        </Link>
        {author.car && <GarageBadge car={author.car} />}
        {author.team ? (
          <p className="text-[0.8125rem] font-semibold text-primary">Equipe</p>
        ) : (
          <p className="text-[0.8125rem] font-semibold">
            <span className="sr-only">Nível: </span>
            {author.level}
          </p>
        )}
        <p className="text-[0.8125rem] text-muted-foreground">
          desde{" "}
          {new Intl.DateTimeFormat("pt-BR", {
            month: "2-digit",
            year: "numeric",
            timeZone: "America/Sao_Paulo",
          }).format(author.since)}
        </p>
      </div>
    </header>
  );
}

/** One post of a topic (the opening post or a reply), with its slots for actions. */
export function PostFrame({
  id,
  author,
  solution = false,
  status = "visible",
  meta,
  children,
  actions,
}: {
  id: string;
  author: ForumAuthor | null;
  solution?: boolean;
  /** pending: waiting for the team; hidden: taken down (only the team sees it) */
  status?: string;
  meta: React.ReactNode;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <article
      id={id}
      className={cn(
        "grid scroll-mt-24 gap-4 border-t border-border py-6 sm:grid-cols-[11rem_1fr] sm:gap-8",
        solution && "border-l-4 border-l-primary bg-pine-soft/60 px-4 sm:px-6",
        status === "pending" && "border-l-4 border-l-warning bg-warning-soft/60 px-4 sm:px-6",
        status === "hidden" && "border-l-4 border-l-destructive px-4 sm:px-6",
      )}
    >
      <PostAuthor author={author} />
      <div className="grid min-w-0 content-start gap-4">
        {status === "pending" && (
          <p className="text-meta font-bold text-warning-foreground">
            Aguardando aprovação da equipe. Por enquanto, só o autor e a equipe veem este post.
          </p>
        )}
        {status === "hidden" && (
          <p className="text-meta font-bold text-destructive">
            Oculto pela equipe. Só a equipe vê este post.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-meta text-muted-foreground">
          {solution && <SolvedBadge />}
          {solution && <span className="font-bold text-primary">Solução aceita</span>}
          {meta}
        </div>
        <div className="max-w-[40rem]">{children}</div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </article>
  );
}

export function PostMeta({ createdAt, editedAt }: { createdAt: Date; editedAt: Date | null }) {
  return (
    <>
      <time dateTime={createdAt.toISOString()}>{formatDateTime(createdAt)}</time>
      {editedAt && <span>· editado</span>}
    </>
  );
}

export function TopicStats({ replies, views }: { replies: number; views: number }) {
  return (
    <p className="flex gap-4 text-meta text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <MessageSquare className="size-4" aria-hidden /> {replies}{" "}
        {replies === 1 ? "resposta" : "respostas"}
      </span>
      <span className="inline-flex items-center gap-1">
        <Eye className="size-4" aria-hidden /> {views.toLocaleString("pt-BR")} visualizações
      </span>
    </p>
  );
}

export function EventBox({ startsAt, place }: { startsAt: Date; place: string | null }) {
  return (
    <dl className="grid gap-2 border-2 border-foreground p-4 sm:grid-cols-2">
      <div className="flex items-start gap-2">
        <CalendarDays className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div>
          <dt className="text-label font-bold text-muted-foreground uppercase">Quando</dt>
          <dd className="font-bold">{formatDateTime(startsAt)}</dd>
        </div>
      </div>
      {place && (
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div>
            <dt className="text-label font-bold text-muted-foreground uppercase">Onde</dt>
            <dd className="font-bold">{place}</dd>
          </div>
        </div>
      )}
    </dl>
  );
}
