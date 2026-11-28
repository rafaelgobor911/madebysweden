import type { Metadata } from "next";
import Link from "next/link";

import { Callout } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { PartCard } from "@/components/mbs/market";
import { buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/input";
import { parts } from "@/lib/sample/community";
import { bmvLinks } from "@/lib/site";

export const metadata: Metadata = { title: "Peças e acessórios" };

export default function PartsPage() {
  return (
    <>
      <PageHeader
        title="Peças e acessórios"
        lead="Classificados da comunidade. Carros ficam no Buy My Volvo."
      />
      <Wrap className="grid gap-10 pb-16 lg:grid-cols-[16rem_1fr] lg:gap-12">
        <form aria-label="Filtros" className="grid content-start gap-4">
          <Field label="Modelo">
            {(p) => (
              <NativeSelect {...p} defaultValue="">
                <option value="">Todos</option>
                <option>XC60</option>
                <option>S60</option>
                <option>EX30</option>
              </NativeSelect>
            )}
          </Field>
          <Field label="Categoria">
            {(p) => (
              <NativeSelect {...p} defaultValue="">
                <option value="">Todas</option>
                <option>Rodas e pneus</option>
                <option>Iluminação</option>
                <option>Acessórios</option>
              </NativeSelect>
            )}
          </Field>
          <Field label="Estado (UF)">
            {(p) => (
              <NativeSelect {...p} defaultValue="">
                <option value="">Todos</option>
                <option>PR</option>
                <option>RS</option>
                <option>SP</option>
              </NativeSelect>
            )}
          </Field>
          <button type="submit" className={buttonVariants({ variant: "outline" })}>
            Filtrar
          </button>
        </form>
        <div className="grid content-start gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-meta text-muted-foreground">
              {parts.length} anúncios ativos (exemplos fictícios)
            </p>
            <Link href="/pecas/anunciar" className={buttonVariants()}>
              Anunciar peça
            </Link>
          </div>
          <ul>
            {parts.map((p) => (
              <PartCard key={p.slug} part={p} />
            ))}
          </ul>
          <Callout title="Quer vender um carro?">
            Carros são anunciados no{" "}
            <a href={bmvLinks.sell} className="font-bold underline underline-offset-4">
              Buy My Volvo
            </a>
            , o site de compra e venda do ecossistema.
          </Callout>
        </div>
      </Wrap>
    </>
  );
}
