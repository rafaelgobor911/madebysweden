import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Breadcrumbs, MoreLink, SectionHeading } from "@/components/mbs/bits";
import { TopicRow } from "@/components/mbs/forum";
import { Section, Wrap } from "@/components/mbs/layout";
import { CarCard, CarRow } from "@/components/mbs/market";
import { StoryCard } from "@/components/mbs/story";
import { cars, models } from "@/lib/sample/community";
import { stories } from "@/lib/sample/content";
import { topics } from "@/lib/sample/forum";
import { bmvLinks } from "@/lib/site";

type ModelId = keyof typeof models;

export function generateStaticParams() {
  return Object.keys(models).map((modelo) => ({ modelo }));
}

export async function generateMetadata({
  params,
}: PageProps<"/modelos/[modelo]">): Promise<Metadata> {
  const model = models[(await params).modelo as ModelId];
  return model ? { title: `Volvo ${model.name}` } : {};
}

/** Model hub: summary, generations, news, forum topics and cars for sale on Buy My Volvo. */
export default async function ModelHubPage({ params }: PageProps<"/modelos/[modelo]">) {
  const model = models[(await params).modelo as ModelId];
  if (!model) notFound();
  const related = stories.filter((s) => s.models?.includes(model.name));
  const modelTopics = topics.filter(
    (t) => t.title.includes(model.name) || t.garage.includes(model.name),
  );
  const modelCars = cars.filter((c) => c.plate === model.name);

  return (
    <>
      <header className="overflow-hidden bg-granite text-granite-foreground">
        <Wrap className="grid gap-6 pt-8">
          <div className="text-foreground">
            <Breadcrumbs
              items={[
                { label: "Início", href: "/" },
                { label: "Modelos", href: "/modelos" },
                { label: model.name },
              ]}
            />
          </div>
          <h1 className="-mb-[0.12em] text-[min(30vw,16rem)] leading-[0.82] font-extrabold tracking-[-0.05em]">
            <span className="sr-only">Volvo </span>
            {model.name}
          </h1>
        </Wrap>
      </header>

      <Wrap className="grid gap-10 py-10 lg:grid-cols-[7fr_5fr] lg:gap-16">
        <p className="max-w-[38rem] text-lead">{model.intro}</p>
        <dl className="grid content-start gap-4 border-2 border-foreground p-5">
          <div className="grid grid-cols-[7rem_1fr] gap-2">
            <dt className="text-label font-bold text-muted-foreground uppercase">Carroceria</dt>
            <dd className="font-bold">{model.body}</dd>
          </div>
          <div className="grid grid-cols-[7rem_1fr] gap-2">
            <dt className="text-label font-bold text-muted-foreground uppercase">Gerações</dt>
            <dd>
              <ul className="grid gap-1">
                {model.generations.map((g) => (
                  <li key={g.name}>
                    <span className="font-bold">{g.name}</span>{" "}
                    <span className="text-muted-foreground">
                      {g.years} · plataforma {g.platform}
                    </span>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
          <div className="grid grid-cols-[7rem_1fr] gap-2">
            <dt className="text-label font-bold text-muted-foreground uppercase">
              Motores no Brasil
            </dt>
            <dd>
              <ul className="grid gap-1">
                {model.engines.map((e) => (
                  <li key={e.name}>
                    <span className="font-bold">{e.name}</span>{" "}
                    <span className="text-muted-foreground">{e.fuel}</span>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt className="sr-only">Fonte</dt>
            <dd className="text-[0.8125rem] text-muted-foreground">
              Dados da taxonomia do Buy My Volvo.
            </dd>
          </div>
        </dl>
      </Wrap>

      <Section labelledBy="h-conteudo">
        <SectionHeading id="h-conteudo" title={`Notícias e matérias do ${model.name}`} />
        <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((s) => (
            <li key={s.slug}>
              <StoryCard story={s} />
            </li>
          ))}
        </ul>
      </Section>

      <Section labelledBy="h-forum">
        <SectionHeading
          id="h-forum"
          title={`${model.name} no fórum`}
          action={{ label: "Ver todos os tópicos", href: "/forum/xc60-2" }}
        />
        <p className="text-meta text-muted-foreground">
          Subfóruns: {model.forumCategories.join(" e ")}. Inclui dúvidas técnicas marcadas com o
          modelo.
        </p>
        <ul>
          {modelTopics.map((t) => (
            <TopicRow key={t.slug} topic={t} />
          ))}
        </ul>
      </Section>

      <Section labelledBy="h-bmv">
        <SectionHeading
          id="h-bmv"
          title={`${model.name} à venda no Buy My Volvo`}
          aside={<span className="text-meta text-muted-foreground">Exemplos fictícios</span>}
        />
        <CarRow>
          {[...modelCars, ...modelCars].map((c, i) => (
            <CarCard
              key={i}
              car={{
                ...c,
                year: i ? "2019" : c.year,
                km: i ? "88.000 km" : c.km,
                price: i ? "R$ 189.900" : c.price,
                place: i ? "Florianópolis/SC" : c.place,
              }}
            />
          ))}
        </CarRow>
        <div className="flex flex-wrap gap-x-8">
          <MoreLink href={bmvLinks.model(model.id)}>Ver todos os {model.name} à venda</MoreLink>
          <MoreLink href={bmvLinks.sell}>Anunciar meu Volvo</MoreLink>
        </div>
      </Section>
    </>
  );
}
