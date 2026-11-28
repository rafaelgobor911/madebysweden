import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ArticlePage } from "@/components/mbs/article";
import { articleSlugs, getArticle } from "@/lib/sample/content";

export function generateStaticParams() {
  return articleSlugs("noticia");
}

export async function generateMetadata({
  params,
}: PageProps<"/noticias/[slug]">): Promise<Metadata> {
  const article = getArticle("noticia", (await params).slug);
  return article ? { title: article.title, description: article.dek } : {};
}

export default async function Page({ params }: PageProps<"/noticias/[slug]">) {
  const article = getArticle("noticia", (await params).slug);
  if (!article) notFound();
  return <ArticlePage article={article} />;
}
