import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { MediaUploader } from "@/components/admin/media-uploader";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { formatDate } from "@/lib/content/format";
import { db } from "@/lib/db/client";
import { listMedia } from "@/lib/media/library";
import { mediaUrl } from "@/lib/media/url";

import { updateMediaAction } from "./actions";

export const metadata: Metadata = { title: "Mídia" };

export default function MediaPage({ searchParams }: PageProps<"/admin/midia">) {
  return (
    <>
      <AdminHeader
        title="Mídia"
        lead="Imagens do portal. Cada envio vira AVIF e WebP em três larguras, sem dados de localização."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <Library searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Library({
  searchParams,
}: {
  searchParams: PageProps<"/admin/midia">["searchParams"];
}) {
  await requireStaff("media");
  const sp = await searchParams;
  const items = await listMedia(db(), typeof sp.q === "string" ? sp.q : "", 120);
  return (
    <div className="grid gap-8">
      {sp.salvo && <Callout tone="success" title="Imagem atualizada." />}
      {sp.erro === "fonte" && (
        <Callout tone="error" title="O link da fonte precisa começar com https://" />
      )}
      <MediaUploader />
      <form role="search" className="flex max-w-xl">
        <label htmlFor="q" className="sr-only">
          Buscar imagens
        </label>
        <Input
          id="q"
          name="q"
          defaultValue={typeof sp.q === "string" ? sp.q : ""}
          placeholder="Buscar por texto alternativo, legenda ou crédito"
          className="border-r-0"
        />
        <Button type="submit" variant="outline">
          Buscar
        </Button>
      </form>
      {items.length === 0 ? (
        <p className="text-muted-foreground">Nenhuma imagem ainda.</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((m) => {
            const preview =
              m.variants.find((v) => v.format === "webp" && v.w <= 960) ?? m.variants[0];
            return (
              <li
                key={m.id}
                id={`m-${m.id}`}
                className="grid content-start gap-3 border border-border p-3"
              >
                {preview && (
                  <img
                    src={mediaUrl(preview.path)}
                    alt={m.alt}
                    className="aspect-[3/2] w-full bg-granite object-cover"
                    loading="lazy"
                  />
                )}
                <p className="text-[0.8125rem] text-muted-foreground">
                  {m.width} × {m.height} · {formatDate(m.createdAt)}
                </p>
                <form action={updateMediaAction} className="grid gap-2">
                  <input type="hidden" name="id" value={m.id} />
                  {(
                    [
                      ["alt", "Texto alternativo", m.alt],
                      ["caption", "Legenda", m.caption],
                      ["credit", "Crédito", m.credit],
                      ["sourceUrl", "Link da fonte", m.sourceUrl],
                    ] as const
                  ).map(([name, label, value]) => (
                    <div key={name} className="grid gap-1">
                      <label htmlFor={`${name}-${m.id}`} className="text-[0.8125rem] font-bold">
                        {label}
                      </label>
                      <Input
                        id={`${name}-${m.id}`}
                        name={name}
                        defaultValue={value ?? ""}
                        className="h-10"
                      />
                    </div>
                  ))}
                  <Button type="submit" variant="outline" size="sm" className="justify-self-start">
                    Salvar
                  </Button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
