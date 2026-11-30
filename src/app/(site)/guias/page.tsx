import type { Metadata } from "next";

import { PageHeader, Wrap } from "@/components/mbs/layout";
import { CategoryNav, PostList } from "@/components/mbs/story-list";
import { alternatesFor } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Guias",
  description: "Manutenção e técnica, com a aplicabilidade e a data da última revisão.",
  alternates: alternatesFor("/guias"),
};

export default function Page({ searchParams }: PageProps<"/guias">) {
  return (
    <>
      <PageHeader
        title="Guias"
        lead="Manutenção e técnica, com a aplicabilidade e a data da última revisão."
      />
      <Wrap className="grid gap-8 pb-16">
        <CategoryNav allHref="/guias" />
        <PostList
          filter={{ type: "guide" }}
          searchParams={searchParams}
          basePath="/guias"
          emptyTitle="Nada publicado por aqui ainda"
        />
      </Wrap>
    </>
  );
}
