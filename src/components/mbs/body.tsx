import { Fragment } from "react";

import { type BodyDoc, type BodyNode, headings } from "@/lib/content/body";
import type { Media } from "@/lib/content/queries";

import { largest, srcSet } from "@/lib/media/url";

import { Photo, PhotoCaption } from "./bits";
import { YouTubeEmbed } from "./youtube";

/** Accepts only http(s), mailto and site-relative links. */
function safeHref(href: unknown): string | null {
  if (typeof href !== "string") return null;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  try {
    const url = new URL(href);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

export function youtubeId(src: unknown): string | null {
  if (typeof src !== "string") return null;
  const m = src.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] ?? null;
}

const isExternal = (href: string) => !href.startsWith("/");

function Text({ node, ugc }: { node: BodyNode; ugc: boolean }) {
  let out: React.ReactNode = node.text ?? "";
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") out = <strong>{out}</strong>;
    else if (mark.type === "italic") out = <em>{out}</em>;
    else if (mark.type === "strike") out = <s>{out}</s>;
    else if (mark.type === "code") out = <code className="bg-granite px-1">{out}</code>;
    else if (mark.type === "link") {
      const href = safeHref(mark.attrs?.href);
      // Links written by members don't pass reputation (rel="ugc nofollow").
      if (href)
        out =
          ugc && isExternal(href) ? (
            <a href={href} rel="ugc nofollow noopener">
              {out}
            </a>
          ) : (
            <a href={href}>{out}</a>
          );
    }
  }
  return <>{out}</>;
}

/** A member's photo in a forum post, at its own proportions. */
function NaturalPhoto({ media }: { media: Media }) {
  const fallback = largest(media);
  if (!fallback) return null;
  return (
    <figure>
      <picture className="block max-w-full bg-granite">
        <source
          type="image/avif"
          srcSet={srcSet(media, "avif")}
          sizes="(min-width: 1024px) 40rem, 100vw"
        />
        <source
          type="image/webp"
          srcSet={srcSet(media, "webp")}
          sizes="(min-width: 1024px) 40rem, 100vw"
        />
        <img
          src={fallback}
          alt={media.alt}
          width={media.width}
          height={media.height}
          loading="lazy"
          decoding="async"
          className="h-auto max-h-[70svh] w-auto max-w-full"
        />
      </picture>
    </figure>
  );
}

/**
 * Renders the TipTap JSON of a post. Unknown node types are skipped, never
 * rendered as HTML, so the body cannot inject markup. `ugc` marks text written
 * by members (forum): external links get rel="ugc nofollow".
 */
export function Body({
  doc,
  media,
  title,
  ugc = false,
}: {
  doc: BodyDoc;
  media: Record<string, Media>;
  title: string;
  ugc?: boolean;
}) {
  const ids = headings(doc).map((h) => h.id);
  let h2 = 0;

  const children = (node: BodyNode) =>
    (node.content ?? []).map((child, i) => <Fragment key={i}>{render(child)}</Fragment>);

  function render(node: BodyNode): React.ReactNode {
    switch (node.type) {
      case "text":
        return <Text node={node} ugc={ugc} />;
      case "hardBreak":
        return <br />;
      case "paragraph":
        return <p>{children(node)}</p>;
      case "heading": {
        const level = Number(node.attrs?.level ?? 2);
        if (level <= 2) return <h2 id={ids[h2++]}>{children(node)}</h2>;
        return <h3>{children(node)}</h3>;
      }
      case "bulletList":
        return <ul>{children(node)}</ul>;
      case "orderedList":
        return <ol>{children(node)}</ol>;
      case "listItem":
        return <li>{children(node)}</li>;
      case "blockquote":
        return <blockquote>{children(node)}</blockquote>;
      case "horizontalRule":
        return <hr className="border-border" />;
      case "image": {
        const m = media[String(node.attrs?.mediaId)];
        if (!m) return null;
        if (ugc) return <NaturalPhoto media={m} />;
        return (
          <figure>
            <Photo
              name=""
              media={m}
              ratio={m.width >= m.height ? "3/2" : "4/3"}
              sizes="(min-width: 1024px) 40rem, 100vw"
            />
            <PhotoCaption caption={m.caption} credit={m.credit} sourceUrl={m.sourceUrl} />
          </figure>
        );
      }
      case "gallery": {
        const items = ((node.attrs?.mediaIds as string[]) ?? [])
          .map((id) => media[id])
          .filter(Boolean) as Media[];
        if (!items.length) return null;
        return (
          <figure>
            <ul
              className="grid grid-cols-2 gap-2 !pl-0 sm:grid-cols-3"
              style={{ listStyle: "none" }}
            >
              {items.map((m) => (
                <li key={m.id}>
                  <Photo name="" media={m} ratio="1/1" sizes="(min-width: 640px) 13rem, 50vw" />
                </li>
              ))}
            </ul>
            <PhotoCaption
              caption={items[0]?.caption}
              credit={items[0]?.credit}
              sourceUrl={items[0]?.sourceUrl}
            />
          </figure>
        );
      }
      case "youtube": {
        const id = youtubeId(node.attrs?.src);
        return id ? <YouTubeEmbed id={id} title={title} /> : null;
      }
      case "instagram": {
        const href = safeHref(node.attrs?.url);
        if (!href || !/instagram\.com\//.test(href)) return null;
        return (
          <p className="border-2 border-foreground p-4">
            <a href={href} className="font-bold">
              Ver a publicação no Instagram
            </a>
          </p>
        );
      }
      default:
        return null;
    }
  }

  return <div className="prose-mbs">{children(doc as BodyNode)}</div>;
}
