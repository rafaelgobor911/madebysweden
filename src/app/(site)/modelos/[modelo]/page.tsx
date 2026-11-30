import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Breadcrumbs, EmptyState, MoreLink, SectionHeading } from "@/components/mbs/bits";
import { TopicRow } from "@/components/mbs/forum";
import { Section, Wrap } from "@/components/mbs/layout";
import { CarCard, CarRow, PartCard } from "@/components/mbs/market";
import { StoryCard } from "@/components/mbs/story";
import { getModel, listPosts, modelIds } from "@/lib/content/queries";
import { cars } from "@/lib/sample/community";
import { categoriesForModel, listTopics } from "@/lib/forum/queries";
import { listParts } from "@/lib/parts/queries";
import { bmvLinks } from "@/lib/site";
import { BODY_LABELS, type BodyType } from "@/lib/taxonomy/types";

export function generateStaticParams() {
  return modelIds();
}

export async function generateMetadata({
  params,
}: PageProps<"/modelos/[modelo]">): Promise<Metadata> {
  const model = await getModel((await params).modelo);
  return model
    ? {
        title: `Volvo ${model.name}`,
        description: model.intro ?? `Notícias, discussões e carros à venda do Volvo ${model.name}.`,
        alternates: { canonical: `/modelos/${model.id}` },
      }
    : {};
}

const years = (g: { yearStart: number; yearEnd: number | null }) =>
  g.yearEnd ? `${g.yearStart} a ${g.yearEnd}` : `desde ${g.yearStart}`;

/** Model hub: summary, generations, news, forum topics and cars for sale on Buy My Volvo. */
export default function ModelHubPage(props: PageProps<"/modelos/[modelo]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <ModelHub {...props} />
    </Suspense>
  );
}

async function ModelHub({ params }: PageProps<"/modelos/[modelo]">) {
  const model = await getModel((await params).modelo);
  if (!model) notFound();
  const related = (await listPosts({ modelId: model.id, pageSize: 6 })).items;
  // Buy My Volvo listings are still samples (Phase 7).
  const modelCars = cars.filter((c) => c.plate === model.name);
  const body = model.bodyTypes.map((b) => BODY_LABELS[b as BodyType] ?? b).join(", ");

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
          <h1 className="-mb-[0.12em] text-[min(30vw,16rem)] leading-[0.82] font-extrabold tracking-[-0.05em] break-words">
            <span className="sr-only">Volvo </span>
            {model.name}
          </h1>
        </Wrap>
      </header>

      <Wrap className="grid gap-10 py-10 lg:grid-cols-[7fr_5fr] lg:gap-16">
        <p className="max-w-[38rem] text-lead">
          {model.intro ??
            `Notícias, guias, discussões dos donos e carros à venda do Volvo ${model.name}, num lugar só.`}
        </p>
        <dl className="grid content-start gap-4 border-2 border-foreground p-5">
          {body && (
            <div className="grid grid-cols-[7rem_1fr] gap-2">
              <dt className="text-label font-bold text-muted-foreground uppercase">Carroceria</dt>
              <dd className="font-bold first-letter:uppercase">{body}</dd>
            </div>
          )}
          {model.generations.length > 0 && (
            <div className="grid grid-cols-[7rem_1fr] gap-2">
              <dt className="text-label font-bold text-muted-foreground uppercase">Gerações</dt>
              <dd>
                <ul className="grid gap-1">
                  {model.generations.map((g) => (
                    <li key={g.name}>
                      <span className="font-bold">{g.name}</span>{" "}
                      <span className="text-muted-foreground">
                        {years(g)}
                        {g.platform ? ` · plataforma ${g.platform}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          {model.engines.length > 0 && (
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
          )}
          <div>
            <dt className="sr-only">Fonte</dt>
            <dd className="text-[0.8125rem] text-muted-foreground">
              {model.inBmv ? "Gerações da taxonomia do Buy My Volvo." : "Ficha em preparação."}
            </dd>
          </div>
        </dl>
      </Wrap>

      <Section labelledBy="h-conteudo">
        <SectionHeading id="h-conteudo" title={`Notícias e matérias do ${model.name}`} />
        {related.length ? (
          <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <li key={p.id}>
                <StoryCard post={p} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={`Ainda não há textos sobre o ${model.name}`}>
            Assim que algo for publicado, aparece aqui.
          </EmptyState>
        )}
      </Section>

      <Section labelledBy="h-forum">
        <Suspense
          fallback={
            <h2 id="h-forum" className="text-title">
              {model.name} no fórum
            </h2>
          }
        >
          <ModelForum id={model.id} name={model.name} />
        </Suspense>
      </Section>

      <Section labelledBy="h-pecas">
        <Suspense
          fallback={
            <h2 id="h-pecas" className="text-title">
              Peças para o {model.name}
            </h2>
          }
        >
          <ModelParts id={model.id} name={model.name} />
        </Suspense>
      </Section>

      {model.inBmv && (
        <Section labelledBy="h-bmv">
          <SectionHeading
            id="h-bmv"
            title={`${model.name} à venda no Buy My Volvo`}
            aside={<span className="text-meta text-muted-foreground">Exemplos fictícios</span>}
          />
          {modelCars.length > 0 && (
            <CarRow>
              {modelCars.map((c) => (
                <CarCard key={c.title} car={c} />
              ))}
            </CarRow>
          )}
          <div className="flex flex-wrap gap-x-8">
            <MoreLink href={bmvLinks.model(model.id)}>Ver todos os {model.name} à venda</MoreLink>
            <MoreLink href={bmvLinks.sell}>Anunciar meu Volvo</MoreLink>
          </div>
        </Section>
      )}
    </>
  );
}

/** Parts and accessories that fit the model (plan 4.7). */
async function ModelParts({ id, name }: { id: string; name: string }) {
  const { items, total } = await listParts({ modelId: id, pageSize: 4 });
  return (
    <>
      <SectionHeading
        id="h-pecas"
        title={`Peças para o ${name}`}
        action={
          total > items.length
            ? { label: `Ver as ${total} peças`, href: `/pecas?modelo=${id}` }
            : undefined
        }
      />
      {items.length > 0 ? (
        <ul>
          {items.map((p) => (
            <PartCard key={p.id} part={p} />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          Nenhuma peça anunciada para o {name} agora.{" "}
          <Link
            href="/pecas/anunciar"
            className="font-bold text-foreground underline underline-offset-4"
          >
            Anuncie a sua
          </Link>
          .
        </p>
      )}
    </>
  );
}

/** Topics about the model (the car on the topic, D-18) and its areas of the forum. */
async function ModelForum({ id, name }: { id: string; name: string }) {
  const [{ items }, areas] = await Promise.all([
    listTopics({ modelIds: [id], pageSize: 5 }),
    categoriesForModel(id),
  ]);
  const area = areas[0];
  return (
    <>
      <SectionHeading
        id="h-forum"
        title={`${name} no fórum`}
        action={
          area
            ? { label: `Área do ${name} no fórum`, href: `/forum/${area.slug}` }
            : { label: "Ir para o fórum", href: "/forum" }
        }
      />
      {items.length > 0 ? (
        <ul>
          {items.map((t) => (
            <TopicRow key={t.id} topic={t} />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          Ainda não há tópicos sobre o {name}.{" "}
          <Link
            href={area ? `/forum/novo?categoria=${area.slug}` : "/forum/novo"}
            className="font-bold text-foreground underline underline-offset-4"
          >
            Abra o primeiro
          </Link>
          .
        </p>
      )}
    </>
  );
}
