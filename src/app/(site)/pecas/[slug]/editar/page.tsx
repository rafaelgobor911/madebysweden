import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { savePartAction } from "@/app/(site)/pecas/actions";
import { Breadcrumbs } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { PartForm } from "@/components/parts/part-form";
import { db } from "@/lib/db/client";
import { isForumStaff } from "@/lib/forum/rules";
import { forumViewer } from "@/lib/forum/session";
import { modelGroups } from "@/lib/members/garage";
import { requireMember } from "@/lib/members/session";
import { mediaUrl } from "@/lib/media/url";
import { getPart, partCategories } from "@/lib/parts/queries";
import { formatPhone, partNumber } from "@/lib/parts/rules";

export const metadata: Metadata = { title: "Editar anúncio", robots: { index: false } };

export default function EditPartPage(props: PageProps<"/pecas/[slug]/editar">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <EditPart {...props} />
    </Suspense>
  );
}

async function EditPart({ params }: PageProps<"/pecas/[slug]/editar">) {
  const { slug } = await params;
  const number = partNumber(slug);
  await requireMember(`/pecas/${slug}/editar`);
  const viewer = (await forumViewer())!;
  const staff = isForumStaff(viewer.role);
  const part = number ? await getPart(number, { profileId: viewer.profileId, staff }) : null;
  if (!part || part.status === "removed" || (part.seller.id !== viewer.profileId && !staff))
    notFound();
  const [categories, models, [contact]] = await Promise.all([
    partCategories(),
    modelGroups(db()),
    db()<{ whatsapp: string | null; email: string | null }[]>`
      select contact_whatsapp as whatsapp, contact_email as email from mbs.part_listings where id = ${part.id}`,
  ]);
  const small = (v: { w: number; format: string; path: string }[]) =>
    v.filter((x) => x.format === "webp").sort((a, b) => a.w - b.w)[0]?.path;
  return (
    <>
      <PageHeader title="Editar anúncio">
        <Breadcrumbs
          items={[
            { label: "Peças e acessórios", href: "/pecas" },
            { label: part.title, href: part.path },
            { label: "Editar" },
          ]}
        />
      </PageHeader>
      <Wrap className="pb-16">
        <PartForm
          action={savePartAction.bind(null, part.id)}
          initial={{
            title: part.title,
            categoryId: part.category.id,
            condition: part.condition,
            price:
              part.priceCents === null
                ? ""
                : (part.priceCents / 100).toLocaleString("pt-BR", {
                    minimumFractionDigits: part.priceCents % 100 ? 2 : 0,
                  }),
            negotiable: part.priceCents === null,
            partNumber: part.partNumber ?? "",
            city: part.city,
            uf: part.uf,
            whatsapp: contact?.whatsapp ? formatPhone(contact.whatsapp) : "",
            email: contact?.email ?? "",
            description: part.description,
            fits: part.fits.map((f) => ({
              modelId: f.modelId,
              yearFrom: f.yearFrom ? String(f.yearFrom) : "",
              yearTo: f.yearTo ? String(f.yearTo) : "",
            })),
            photos: part.photos.map((ph) => {
              const path = small(ph.variants);
              return { id: ph.id, src: path ? mediaUrl(path) : null };
            }),
          }}
          categories={categories}
          models={models}
          submitLabel="Salvar alterações"
          cancelHref={part.path}
        />
      </Wrap>
    </>
  );
}
