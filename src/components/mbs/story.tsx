import Link from "next/link";

import { type Story, storyHref, TYPE_LABEL } from "@/lib/sample/content";

import { Label, Photo } from "./bits";

const typeOrCategory = (s: Story) => (s.pressRelease ? "Press release" : s.category);

/** Home hero: full-bleed photo, very large title. */
export function StoryLead({ story }: { story: Story }) {
  return (
    <article className="pb-14">
      <Link href={storyHref(story)} tabIndex={-1} aria-hidden="true">
        <Photo name={story.plate} ratio="4/3" size="xl" className="md:aspect-[21/9]!" />
      </Link>
      <div className="mx-auto grid w-full max-w-[76rem] gap-4 px-4 pt-8 sm:px-8">
        <Label>
          {TYPE_LABEL[story.type]} · {story.category}
        </Label>
        <h1 className="max-w-[18ch] text-display">
          <Link href={storyHref(story)} className="hover:text-primary">
            {story.title}
          </Link>
        </h1>
        {story.dek && <p className="max-w-[38rem] text-lead text-muted-foreground">{story.dek}</p>}
        <p className="text-meta text-muted-foreground">
          {story.models?.length ? `Para ${story.models.join(", ")} · ` : ""}
          {story.type === "guia" ? "revisado em " : ""}
          {story.date}
        </p>
      </div>
    </article>
  );
}

/** Card with photo: features, related stories. */
export function StoryCard({ story, size = "md" }: { story: Story; size?: "md" | "lg" }) {
  return (
    <article className="grid content-start gap-2.5">
      <Link href={storyHref(story)} tabIndex={-1} aria-hidden="true" className="mb-1">
        <Photo name={story.plate} ratio="3/2" size={size === "lg" ? "lg" : "md"} />
      </Link>
      <Label>{typeOrCategory(story)}</Label>
      <h3
        className={
          size === "lg"
            ? "text-[clamp(1.5rem,1.2rem+1.2vw,2rem)] leading-[1.12] font-extrabold tracking-[-0.03em]"
            : "text-heading"
        }
      >
        <Link href={storyHref(story)} className="hover:text-primary">
          {story.title}
        </Link>
      </h3>
      {story.dek && (
        <p className={size === "lg" ? "text-lead text-muted-foreground" : "text-muted-foreground"}>
          {story.dek}
        </p>
      )}
    </article>
  );
}

/** Text-only row with the date in the margin: news lists. */
export function StoryRow({ story }: { story: Story }) {
  return (
    <li className="grid grid-cols-[3.5rem_1fr] gap-4 border-t border-border py-4">
      <time className="pt-0.5 text-meta font-bold tabular-nums">{story.date.slice(0, 5)}</time>
      <div className="grid gap-1">
        <h3 className="text-heading">
          <Link href={storyHref(story)} className="hover:text-primary">
            {story.title}
          </Link>
        </h3>
        <p className="text-meta text-muted-foreground">{typeOrCategory(story)}</p>
      </div>
    </li>
  );
}

/** Row with thumbnail: archive and category lists. */
export function StoryListItem({ story }: { story: Story }) {
  return (
    <li className="grid grid-cols-[6.5rem_1fr] gap-4 border-t border-border py-5 sm:grid-cols-[12rem_1fr] sm:gap-6">
      <Link href={storyHref(story)} tabIndex={-1} aria-hidden="true">
        <Photo name={story.plate} ratio="4/3" size="sm" className="sm:[&>span]:text-[3rem]" />
      </Link>
      <div className="grid content-start gap-1.5">
        <Label>{typeOrCategory(story)}</Label>
        <h3 className="text-heading sm:text-[1.375rem] sm:leading-tight">
          <Link href={storyHref(story)} className="hover:text-primary">
            {story.title}
          </Link>
        </h3>
        {story.dek && <p className="hidden text-muted-foreground sm:block">{story.dek}</p>}
        <p className="text-meta text-muted-foreground">
          {story.author} · {story.date}
        </p>
      </div>
    </li>
  );
}
