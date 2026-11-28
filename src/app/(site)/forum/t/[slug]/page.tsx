import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs, Callout, GarageBadge, SolvedBadge } from "@/components/mbs/bits";
import { Composer, PostCard, TopicRow, TopicStats } from "@/components/mbs/forum";
import { Section, Wrap } from "@/components/mbs/layout";
import { Button } from "@/components/ui/button";
import { KIND_LABEL, thread, topics } from "@/lib/sample/forum";

export function generateStaticParams() {
  return [{ slug: thread.slug }];
}

export async function generateMetadata({
  params,
}: PageProps<"/forum/t/[slug]">): Promise<Metadata> {
  return (await params).slug === thread.slug ? { title: thread.title } : {};
}

/** Topic page: technical question with the accepted solution highlighted. */
export default async function TopicPage({ params }: PageProps<"/forum/t/[slug]">) {
  if ((await params).slug !== thread.slug) notFound();
  const [first, ...replies] = thread.posts;
  const solution = replies.find((p) => p.solution);
  return (
    <>
      <Wrap as="header" className="grid gap-4 pt-8 pb-6">
        <Breadcrumbs
          items={[
            { label: "Fórum", href: "/forum" },
            { label: thread.category.group },
            { label: thread.category.name, href: `/forum/${thread.category.slug}` },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-label font-bold text-muted-foreground uppercase">
            {KIND_LABEL[thread.kind]}
          </span>
          {thread.solved && <SolvedBadge />}
        </div>
        <h1 className="max-w-[26ch] text-headline">{thread.title}</h1>
        <dl className="flex flex-wrap gap-x-6 gap-y-2 text-meta">
          {[
            ["Modelo", `${thread.vehicle.model} (${thread.vehicle.generation})`],
            ["Ano", thread.vehicle.year],
            ["Motor", thread.vehicle.engine],
            ["Km", thread.vehicle.km],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-1.5">
              <dt className="text-muted-foreground">{k}:</dt>
              <dd className="font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TopicStats replies={thread.replies} views={thread.views} />
          <Button variant="outline" size="sm">
            Seguir tópico
          </Button>
        </div>
      </Wrap>

      <Wrap className="grid gap-8 pb-12">
        {solution && (
          <Callout tone="success" title="Este tópico tem uma solução">
            <a href={`#${solution.id}`} className="font-bold underline underline-offset-4">
              Ir para a resposta de {solution.author}
            </a>{" "}
            <GarageBadge car={solution.garage} />
          </Callout>
        )}
        <div>
          <PostCard post={first} first />
          {replies.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
        <Callout title="Guia relacionado">
          <Link href={thread.linkedArticle.href} className="font-bold underline underline-offset-4">
            {thread.linkedArticle.title}
          </Link>
        </Callout>
        <Composer />
      </Wrap>

      <Section labelledBy="h-relacionados">
        <h2 id="h-relacionados" className="text-title">
          Tópicos relacionados
        </h2>
        <ul>
          {topics.slice(1, 4).map((t) => (
            <TopicRow key={t.slug} topic={t} />
          ))}
        </ul>
      </Section>
    </>
  );
}
