import { largest, mediaUrl } from "@/lib/media/url";
import { pathFor, type Post } from "@/lib/content/queries";
import { absoluteUrl, site } from "@/lib/site";

const toAbsolute = (url: string) => (url.startsWith("http") ? url : absoluteUrl(url));

export const organizationJsonLd = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: site.name,
  url: site.url,
  sameAs: [site.instagram.url],
});

export function articleJsonLd(post: Post) {
  const image = post.featured ? largest(post.featured) : null;
  return {
    "@context": "https://schema.org",
    "@type": post.type === "news" ? "NewsArticle" : "Article",
    headline: post.title,
    description: post.seoDescription ?? post.dek ?? undefined,
    datePublished: post.publishedAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    mainEntityOfPage: absoluteUrl(pathFor(post)),
    image: image ? [toAbsolute(image)] : undefined,
    author: post.author
      ? {
          "@type": "Person",
          name: post.author.name,
          url: absoluteUrl(`/autores/${post.author.handle}`),
        }
      : { "@type": "Organization", name: site.name },
    publisher: { "@type": "Organization", name: site.name, url: site.url },
    inLanguage: "pt-BR",
  };
}

export function breadcrumbJsonLd(items: { label: string; href?: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.label,
      item: item.href ? absoluteUrl(item.href) : undefined,
    })),
  };
}

/** A forum topic and its replies (schema.org DiscussionForumPosting). */
export function forumTopicJsonLd(topic: {
  title: string;
  path: string;
  bodyText: string;
  createdAt: Date;
  editedAt: Date | null;
  author: { handle: string } | null;
  repliesCount: number;
  likes: number;
  posts: { id: string; author: { handle: string } | null; createdAt: Date; text: string }[];
}) {
  const person = (a: { handle: string } | null) =>
    a
      ? { "@type": "Person", name: a.handle, url: absoluteUrl(`/u/${a.handle}`) }
      : { "@type": "Person", name: "usuário removido" };
  return {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    headline: topic.title,
    text: topic.bodyText.slice(0, 5000),
    url: absoluteUrl(topic.path),
    datePublished: topic.createdAt.toISOString(),
    dateModified: (topic.editedAt ?? topic.createdAt).toISOString(),
    author: person(topic.author),
    inLanguage: "pt-BR",
    interactionStatistic: [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/CommentAction",
        userInteractionCount: topic.repliesCount,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: topic.likes,
      },
    ],
    comment: topic.posts.slice(0, 50).map((p) => ({
      "@type": "Comment",
      url: absoluteUrl(`${topic.path}#post-${p.id}`),
      author: person(p.author),
      datePublished: p.createdAt.toISOString(),
      text: p.text.slice(0, 2000),
    })),
  };
}

const ITEM_CONDITION = {
  new: "https://schema.org/NewCondition",
  used: "https://schema.org/UsedCondition",
  refurbished: "https://schema.org/RefurbishedCondition",
} as const;

/** A part ad (schema.org Product with an Offer when the price is set, plan 4.9). */
export function partJsonLd(part: {
  title: string;
  path: string;
  description: string;
  condition: keyof typeof ITEM_CONDITION;
  priceCents: number | null;
  partNumber: string | null;
  status: string;
  category: { name: string };
  photos: { variants: { path: string; w: number; format: string }[] }[];
  seller: { handle: string };
}) {
  const images = part.photos
    .map((ph) => ph.variants.filter((v) => v.format === "webp").sort((a, b) => b.w - a.w)[0])
    .filter((v) => v !== undefined)
    .map((v) => toAbsolute(mediaUrl(v.path)));
  const url = absoluteUrl(part.path);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: part.title,
    description: part.description.slice(0, 5000),
    url,
    category: part.category.name,
    mpn: part.partNumber ?? undefined,
    itemCondition: ITEM_CONDITION[part.condition],
    image: images.length ? images : undefined,
    offers:
      part.priceCents === null
        ? undefined
        : {
            "@type": "Offer",
            url,
            price: (part.priceCents / 100).toFixed(2),
            priceCurrency: "BRL",
            availability:
              part.status === "sold" ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
            itemCondition: ITEM_CONDITION[part.condition],
            seller: {
              "@type": "Person",
              name: part.seller.handle,
              url: absoluteUrl(`/u/${part.seller.handle}`),
            },
          },
  };
}
