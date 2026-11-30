import type { Metadata } from "next";

import { PageHeader, Wrap } from "@/components/mbs/layout";
import { CategoryNav, PostList } from "@/components/mbs/story-list";
import { alternatesFor } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Notícias",
  description: "O que acontece com a Volvo no Brasil e no mundo, em textos curtos.",
  alternates: alternatesFor("/noticias"),
};

export default function Page({ searchParams }: PageProps<"/noticias">) {
  return (
    <>
      <PageHeader
        title="Notícias"
        lead="O que acontece com a Volvo no Brasil e no mundo, em textos curtos."
      />
      <Wrap className="grid gap-8 pb-16">
        <CategoryNav allHref="/noticias" />
        <PostList
          filter={{ type: "news" }}
          searchParams={searchParams}
          basePath="/noticias"
          emptyTitle="Nada publicado por aqui ainda"
        />
      </Wrap>
    </>
  );
}
