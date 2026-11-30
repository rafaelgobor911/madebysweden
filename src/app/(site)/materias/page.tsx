import type { Metadata } from "next";

import { PageHeader, Wrap } from "@/components/mbs/layout";
import { CategoryNav, PostList } from "@/components/mbs/story-list";
import { alternatesFor } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Matérias",
  description: "Histórias, testes e análises, com calma.",
  alternates: alternatesFor("/materias"),
};

export default function Page({ searchParams }: PageProps<"/materias">) {
  return (
    <>
      <PageHeader title="Matérias" lead="Histórias, testes e análises, com calma." />
      <Wrap className="grid gap-8 pb-16">
        <CategoryNav allHref="/materias" />
        <PostList
          filter={{ type: "feature" }}
          searchParams={searchParams}
          basePath="/materias"
          emptyTitle="Nada publicado por aqui ainda"
        />
      </Wrap>
    </>
  );
}
