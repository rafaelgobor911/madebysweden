import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  Avatar,
  Breadcrumbs,
  Callout,
  GarageBadge,
  Label,
  Photo,
  StatusBadge,
} from "@/components/mbs/bits";
import { Section, Wrap } from "@/components/mbs/layout";
import { PartCard } from "@/components/mbs/market";
import { buttonVariants } from "@/components/ui/button";
import { parts } from "@/lib/sample/community";

export function generateStaticParams() {
  return parts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/pecas/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const part = parts.find((p) => p.slug === slug);
  return part ? { title: part.title } : {};
}

/** Part listing: photos, structured fields, contact for signed-in members, safety tips. */
export default function PartPage(props: PageProps<"/pecas/[slug]">) {
  // The address is read inside <Suspense> (D-90), as in the article pages.
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Part {...props} />
    </Suspense>
  );
}

async function Part({ params }: PageProps<"/pecas/[slug]">) {
  const { slug } = await params;
  const part = parts.find((p) => p.slug === slug);
  if (!part) notFound();
  const model = part.compatible[0]?.model ?? "Peça";
  return (
    <>
      <Wrap className="grid gap-4 pt-8">
        <Breadcrumbs
          items={[
            { label: "Peças e acessórios", href: "/pecas" },
            { label: part.category },
            { label: part.title },
          ]}
        />
      </Wrap>
      <Wrap className="grid gap-10 py-6 lg:grid-cols-[7fr_5fr] lg:gap-14">
        <div className="grid content-start gap-3">
          <Photo name={model} ratio="4/3" size="lg" />
          <ul className="grid grid-cols-4 gap-3" aria-label="Fotos do anúncio">
            {[1, 2, 3, 4].map((n) => (
              <li key={n}>
                <Photo name={model} ratio="1/1" size="sm" className="[&>span]:text-xl" />
              </li>
            ))}
          </ul>
        </div>

        <div className="grid content-start gap-6">
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={part.status} />
              <span className="text-meta text-muted-foreground">Expira em {part.expiresIn}</span>
            </div>
            <Label>
              {part.category} · {part.condition}
            </Label>
            <h1 className="text-[clamp(1.75rem,1.4rem+1.6vw,2.5rem)] leading-[1.08] font-extrabold tracking-[-0.035em]">
              {part.title}
            </h1>
            <p className="text-[2rem] font-extrabold tracking-[-0.03em]">{part.price}</p>
          </div>

          <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-3 border-y-2 border-foreground py-4">
            <dt className="text-muted-foreground">Serve em</dt>
            <dd className="font-bold">
              {part.compatible.map((c) => `${c.model} (${c.years})`).join(", ")}
            </dd>
            <dt className="text-muted-foreground">Estado</dt>
            <dd className="font-bold">{part.condition}</dd>
            <dt className="text-muted-foreground">Part number</dt>
            <dd className="font-bold">{part.partNumber ?? "Não informado"}</dd>
            <dt className="text-muted-foreground">Local</dt>
            <dd className="font-bold">{part.place}</dd>
            <dt className="text-muted-foreground">Publicado</dt>
            <dd className="font-bold">{part.postedAt}</dd>
          </dl>

          <div className="grid gap-3 bg-granite p-5">
            <div className="flex items-center gap-3">
              <Avatar name={part.seller.name} />
              <div className="grid gap-1">
                <Link href={`/u/${part.seller.handle}`} className="font-bold hover:text-primary">
                  {part.seller.handle}
                </Link>
                <GarageBadge car={part.seller.garage} />
              </div>
            </div>
            <p className="text-meta text-muted-foreground">
              {part.seller.reputation} pontos de reputação · membro desde {part.seller.joined}
            </p>
            <Link href="/entrar" className={buttonVariants({ size: "lg" })}>
              Entre para ver o contato
            </Link>
            <p className="text-meta text-muted-foreground">
              O contato aparece só para quem tem conta, para evitar robôs de spam.
            </p>
          </div>

          <Callout tone="warning" title="Negocie com segurança">
            <ul className="mt-1 grid list-[square] gap-1 pl-5">
              <li>Prefira ver a peça pessoalmente antes de pagar.</li>
              <li>Desconfie de preços muito abaixo do normal e de pressa para fechar.</li>
              <li>Não envie sinal para desconhecidos.</li>
            </ul>
            <p className="mt-2">
              O Made by Sweden não intermedia nem garante negociações entre membros.
            </p>
          </Callout>
        </div>
      </Wrap>

      <Section labelledBy="h-descricao">
        <h2 id="h-descricao" className="text-title">
          Descrição
        </h2>
        <div className="grid max-w-[40rem] gap-3 text-[1.0625rem] leading-relaxed">
          {part.description.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </Section>

      <Section labelledBy="h-outras">
        <h2 id="h-outras" className="text-title">
          Outros anúncios
        </h2>
        <ul>
          {parts
            .filter((p) => p.slug !== part.slug)
            .map((p) => (
              <PartCard key={p.slug} part={p} />
            ))}
        </ul>
      </Section>
    </>
  );
}
