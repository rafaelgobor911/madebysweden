import Link from "next/link";
import { Suspense } from "react";

import { AdSlot, Label, MoreLink, SectionHeading } from "@/components/mbs/bits";
import { TopicRow } from "@/components/mbs/forum";
import { Section, Wrap } from "@/components/mbs/layout";
import { CarCard, CarRow } from "@/components/mbs/market";
import { StoryCard, StoryLead, StoryRow } from "@/components/mbs/story";
import { JsonLd } from "@/components/json-ld";
import { adsEnabled, getHomeHighlight, listPosts, pathFor } from "@/lib/content/queries";
import { cars } from "@/lib/sample/community";
import { listTopics } from "@/lib/forum/queries";
import { organizationJsonLd } from "@/lib/seo/json-ld";
import { bmvLinks, site } from "@/lib/site";

export default async function HomePage() {
  const highlight = await getHomeHighlight();
  const [news, features, adsOn] = await Promise.all([
    listPosts({ type: "news", pageSize: 4 }),
    listPosts({ types: ["feature", "guide"], excludeId: highlight?.id, pageSize: 3 }),
    adsEnabled(),
  ]);
  const [lead, ...more] = features.items;

  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      {highlight && <StoryLead post={highlight} />}

      <Wrap className="grid border-t border-border lg:grid-cols-[5fr_7fr] lg:gap-16">
        <section aria-labelledby="h-noticias" className="grid content-start gap-4 py-12">
          <h2 id="h-noticias" className="text-title">
            Notícias
          </h2>
          <ol>
            {news.items.map((p) => (
              <StoryRow key={p.id} post={p} />
            ))}
          </ol>
          <MoreLink href="/noticias">Todas as notícias</MoreLink>
        </section>

        <section aria-labelledby="h-materias" className="grid content-start gap-6 py-12">
          <h2 id="h-materias" className="text-title">
            Matérias
          </h2>
          {lead && <StoryCard post={lead} size="lg" />}
          <ul className="grid gap-6 sm:grid-cols-2">
            {more.map((p) => (
              <li key={p.id} className="grid content-start gap-1.5 border-t border-border pt-4">
                <Label>{p.category?.name ?? "Matéria"}</Label>
                <h3 className="text-heading">
                  <Link href={pathFor(p)} className="hover:text-primary">
                    {p.title}
                  </Link>
                </h3>
              </li>
            ))}
          </ul>
          <MoreLink href="/materias">Todas as matérias</MoreLink>
        </section>
      </Wrap>

      <Wrap>
        <AdSlot format="leaderboard" enabled={adsOn} />
      </Wrap>

      <Section id="forum" labelledBy="h-forum">
        <SectionHeading
          id="h-forum"
          title="No fórum agora"
          action={{ label: "Ir para o fórum", href: "/forum" }}
        />
        <Suspense fallback={<div className="min-h-96" />}>
          <ForumNow />
        </Suspense>
      </Section>

      <Section labelledBy="h-bmv">
        <SectionHeading
          id="h-bmv"
          title="À venda no Buy My Volvo"
          aside={<span className="text-meta text-muted-foreground">Exemplos fictícios</span>}
        />
        <CarRow>
          {cars.map((c) => (
            <CarCard key={c.title} car={c} />
          ))}
        </CarRow>
        <MoreLink href={bmvLinks.home}>Ver todos os carros à venda</MoreLink>
      </Section>

      <section aria-labelledby="h-insta" className="bg-pine text-on-pine">
        <Wrap className="grid items-end gap-6 py-14 md:grid-cols-[1fr_auto]">
          <h2
            id="h-insta"
            className="max-w-[22ch] text-[clamp(1.75rem,1.2rem+2.2vw,3rem)] leading-[1.05] font-extrabold tracking-[-0.035em]"
          >
            A comunidade também está no Instagram:{" "}
            <span className="block font-medium">@{site.instagram.handle}</span>
          </h2>
          <a
            href={site.instagram.url}
            className="inline-flex h-12 items-center justify-self-start bg-on-pine px-6 font-bold text-ink hover:opacity-90"
          >
            Seguir no Instagram
          </a>
        </Wrap>
      </section>
    </>
  );
}

async function ForumNow() {
  const { items } = await listTopics({ pageSize: 4 });
  return (
    <ul>
      {items.map((t) => (
        <TopicRow key={t.id} topic={t} />
      ))}
    </ul>
  );
}
