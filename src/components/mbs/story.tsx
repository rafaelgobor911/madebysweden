import Link from "next/link";

import { formatDate, formatDayMonth } from "@/lib/content/format";
import { pathFor, type PostSummary, TYPE_LABEL } from "@/lib/content/queries";

import { Label, Photo } from "./bits";

const labelOf = (p: PostSummary) =>
  p.isPressRelease ? "Press release" : (p.category?.name ?? TYPE_LABEL[p.type]);

/** Home hero: full-bleed photo, very large title. */
export function StoryLead({ post }: { post: PostSummary }) {
  return (
    <article className="pb-14">
      <Link href={pathFor(post)} tabIndex={-1} aria-hidden="true">
        <Photo
          name={post.plate}
          media={post.featured}
          ratio="4/3"
          size="xl"
          sizes="100vw"
          priority
          className="md:aspect-[21/9]!"
        />
      </Link>
      <div className="mx-auto grid w-full max-w-[76rem] gap-4 px-4 pt-8 sm:px-8">
        <Label>
          {TYPE_LABEL[post.type]}
          {post.category ? ` · ${post.category.name}` : ""}
        </Label>
        <h1 className="max-w-[18ch] text-display">
          <Link href={pathFor(post)} className="hover:text-primary">
            {post.title}
          </Link>
        </h1>
        {post.dek && <p className="max-w-[38rem] text-lead text-muted-foreground">{post.dek}</p>}
        <p className="text-meta text-muted-foreground">
          {post.models.length ? `Para ${post.models.map((m) => m.name).join(", ")} · ` : ""}
          {formatDate(post.publishedAt)}
        </p>
      </div>
    </article>
  );
}

/** Card with photo: features, related stories. */
export function StoryCard({ post, size = "md" }: { post: PostSummary; size?: "md" | "lg" }) {
  return (
    <article className="grid content-start gap-2.5">
      <Link href={pathFor(post)} tabIndex={-1} aria-hidden="true" className="mb-1">
        <Photo
          name={post.plate}
          media={post.featured}
          ratio="3/2"
          size={size === "lg" ? "lg" : "md"}
          sizes={
            size === "lg"
              ? "(min-width: 1024px) 40rem, 100vw"
              : "(min-width: 1024px) 24rem, (min-width: 640px) 50vw, 100vw"
          }
        />
      </Link>
      <Label>{labelOf(post)}</Label>
      <h3
        className={
          size === "lg"
            ? "text-[clamp(1.5rem,1.2rem+1.2vw,2rem)] leading-[1.12] font-extrabold tracking-[-0.03em]"
            : "text-heading"
        }
      >
        <Link href={pathFor(post)} className="hover:text-primary">
          {post.title}
        </Link>
      </h3>
      {post.dek && (
        <p className={size === "lg" ? "text-lead text-muted-foreground" : "text-muted-foreground"}>
          {post.dek}
        </p>
      )}
    </article>
  );
}

/** Text-only row with the date in the margin: news lists. */
export function StoryRow({ post }: { post: PostSummary }) {
  return (
    <li className="grid grid-cols-[3.5rem_1fr] gap-4 border-t border-border py-4">
      <time
        dateTime={post.publishedAt.toISOString()}
        className="pt-0.5 text-meta font-bold tabular-nums"
      >
        {formatDayMonth(post.publishedAt)}
      </time>
      <div className="grid gap-1">
        <h3 className="text-heading">
          <Link href={pathFor(post)} className="hover:text-primary">
            {post.title}
          </Link>
        </h3>
        <p className="text-meta text-muted-foreground">{labelOf(post)}</p>
      </div>
    </li>
  );
}

/** Row with thumbnail: archive and category lists. */
export function StoryListItem({ post }: { post: PostSummary }) {
  return (
    <li className="grid grid-cols-[6.5rem_1fr] gap-4 border-t border-border py-5 sm:grid-cols-[12rem_1fr] sm:gap-6">
      <Link href={pathFor(post)} tabIndex={-1} aria-hidden="true">
        <Photo
          name={post.plate}
          media={post.featured}
          ratio="4/3"
          size="sm"
          sizes="12rem"
          className="sm:[&>span]:text-[3rem]"
        />
      </Link>
      <div className="grid content-start gap-1.5">
        <Label>{labelOf(post)}</Label>
        <h3 className="text-heading sm:text-[1.375rem] sm:leading-tight">
          <Link href={pathFor(post)} className="hover:text-primary">
            {post.title}
          </Link>
        </h3>
        {post.dek && <p className="hidden text-muted-foreground sm:block">{post.dek}</p>}
        <p className="text-meta text-muted-foreground">
          {post.author ? `${post.author.name} · ` : ""}
          <time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt)}</time>
        </p>
      </div>
    </li>
  );
}
