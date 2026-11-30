import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { savePartAction } from "@/app/(site)/pecas/actions";
import { Breadcrumbs, Callout } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { PartForm } from "@/components/parts/part-form";
import { buttonVariants } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { forumViewer } from "@/lib/forum/session";
import { modelGroups } from "@/lib/members/garage";
import { requireMember } from "@/lib/members/session";
import { partCategories } from "@/lib/parts/queries";
import { PartError, sellerGate } from "@/lib/parts/write";

export const metadata: Metadata = { title: "Anunciar peça", robots: { index: false } };

export default function NewPartPage() {
  return (
    <>
      <PageHeader title="Anunciar peça" lead="Peças e acessórios. Carros ficam no Buy My Volvo.">
        <Breadcrumbs
          items={[{ label: "Peças e acessórios", href: "/pecas" }, { label: "Anunciar" }]}
        />
      </PageHeader>
      <Wrap className="pb-16">
        <Suspense fallback={<div className="min-h-svh" />}>
          <NewPart />
        </Suspense>
      </Wrap>
    </>
  );
}

async function NewPart() {
  const { profile } = await requireMember("/pecas/anunciar");
  const viewer = (await forumViewer())!;
  try {
    await sellerGate(db(), viewer);
  } catch (e) {
    if (!(e instanceof PartError)) throw e;
    return (
      <Callout tone="warning" title="Você ainda não pode anunciar">
        <p>{e.message}</p>
        <p className="mt-2">
          <Link href="/forum" className={buttonVariants({ variant: "outline" })}>
            Ir para o fórum
          </Link>
        </p>
      </Callout>
    );
  }
  const [categories, models] = await Promise.all([partCategories(), modelGroups(db())]);
  return (
    <PartForm
      action={savePartAction.bind(null, null)}
      initial={{
        title: "",
        categoryId: "",
        condition: "",
        price: "",
        negotiable: false,
        partNumber: "",
        city: profile.city ?? "",
        uf: profile.uf ?? "",
        whatsapp: "",
        email: "",
        description: "",
        fits: [],
        photos: [],
      }}
      categories={categories}
      models={models}
      submitLabel="Publicar anúncio"
      cancelHref="/pecas"
    />
  );
}
