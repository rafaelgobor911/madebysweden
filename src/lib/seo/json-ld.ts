import { largest } from "@/lib/media/url";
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
