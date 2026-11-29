import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PhotoUploader, VehicleForm } from "@/components/account/member-forms";
import { MemberImage } from "@/components/account/photo";
import { AccountShell } from "@/components/account/shell";
import { Callout, Label } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { GARAGE_PHOTOS_MAX, listGarage, vehicleLabel } from "@/lib/members/garage";
import { requireMember } from "@/lib/members/session";
import { FAMILY_LABEL, type Family } from "@/lib/taxonomy/extra";

import { deleteVehicleAction, removePhotoAction, saveVehicleAction } from "../member-actions";

export const metadata: Metadata = { title: "Minha garagem", robots: { index: false } };

const OK: Record<string, string> = {
  adicionado: "Carro adicionado à garagem.",
  salvo: "Carro salvo.",
  excluido: "Carro removido da garagem.",
  "foto-removida": "Foto removida.",
};

const FAMILY_ORDER: Family[] = ["atual", "eletricos", "2000-2018", "classicos"];

export default function GaragePage(props: PageProps<"/conta/garagem">) {
  return (
    <AccountShell
      title="Minha garagem"
      lead="Os Volvo que você tem ou já teve. O carro principal aparece ao lado do seu nome no fórum."
      wide
    >
      <Suspense fallback={<div className="min-h-96" />}>
        <Garage {...props} />
      </Suspense>
    </AccountShell>
  );
}

async function Garage({ searchParams }: PageProps<"/conta/garagem">) {
  const { profile } = await requireMember("/conta/garagem");
  const sp = await searchParams;
  const ok = typeof sp.ok === "string" ? OK[sp.ok] : undefined;
  const sql = db();
  const [vehicles, models] = await Promise.all([
    listGarage(sql, profile.id),
    sql<{ id: string; name: string; family: Family }[]>`
      select id, name, family from mbs.vehicle_models where parent_id is null order by sort_order`,
  ]);
  const groups = FAMILY_ORDER.map((family) => ({
    family: FAMILY_LABEL[family],
    items: models.filter((m) => m.family === family),
  })).filter((g) => g.items.length);

  return (
    <div className="grid gap-10">
      {ok && <Callout tone="success" title={ok} />}
      {vehicles.length === 0 && (
        <p className="text-muted-foreground">
          Sua garagem está vazia. Comece pelo carro que você tem hoje.
        </p>
      )}
      <ul className="grid gap-6">
        {vehicles.map((v) => {
          const label = `Volvo ${vehicleLabel(v)}`;
          return (
            <li key={v.id} className="grid gap-4 border-2 border-foreground p-4">
              <div className="grid gap-1">
                <Label>
                  {v.ownership === "own" ? "Tenho" : "Já tive"}
                  {v.isPrimary ? " · principal" : ""}
                </Label>
                <h2 className="text-heading">{label}</h2>
                <p className="text-meta text-muted-foreground">
                  {[
                    v.generationName,
                    v.color,
                    v.km != null ? `${v.km.toLocaleString("pt-BR")} km` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Sem mais detalhes"}
                </p>
              </div>
              {v.photos.length > 0 && (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {v.photos.map((photo, i) => (
                    <li key={photo.id} className="grid gap-1">
                      <MemberImage
                        photo={photo}
                        alt={`${label}, foto ${i + 1}`}
                        className="aspect-[4/3] w-full bg-granite object-cover"
                      />
                      <form action={removePhotoAction}>
                        <input type="hidden" name="id" value={photo.id} />
                        <Button
                          type="submit"
                          variant="ghost"
                          size="sm"
                          aria-label={`Remover: foto ${i + 1} do ${label}`}
                        >
                          Remover
                        </Button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
              {v.photos.length < GARAGE_PHOTOS_MAX && (
                <PhotoUploader
                  kind="garage"
                  vehicleId={v.id}
                  label={`Enviar fotos do ${v.modelName}`}
                  alt={label}
                  multiple
                />
              )}
              <details className="border-t border-border pt-3">
                <summary className="cursor-pointer font-bold">Editar {label}</summary>
                <div className="pt-4">
                  <VehicleForm
                    action={saveVehicleAction}
                    models={groups}
                    submitLabel="Salvar carro"
                    initial={{
                      id: v.id,
                      modelId: v.modelId,
                      year: String(v.year),
                      version: v.version ?? "",
                      color: v.color ?? "",
                      km: v.km != null ? String(v.km) : "",
                      ownership: v.ownership,
                      isPrimary: v.isPrimary,
                    }}
                  />
                </div>
              </details>
              <form action={deleteVehicleAction}>
                <input type="hidden" name="id" value={v.id} />
                <Button
                  type="submit"
                  variant="destructive"
                  size="sm"
                  aria-label={`Remover da garagem: ${label}`}
                >
                  Remover da garagem
                </Button>
              </form>
            </li>
          );
        })}
      </ul>
      <section aria-labelledby="h-novo" className="grid gap-4 border-t-2 border-foreground pt-6">
        <h2 id="h-novo" className="text-title">
          Adicionar um carro
        </h2>
        <VehicleForm
          action={saveVehicleAction}
          models={groups}
          submitLabel="Adicionar à garagem"
          initial={{
            modelId: "",
            year: "",
            version: "",
            color: "",
            km: "",
            ownership: "own",
            isPrimary: vehicles.length === 0,
          }}
        />
      </section>
      <p className="flex flex-wrap gap-6">
        <Link href={`/u/${profile.handle}`} className="underline underline-offset-4">
          Ver meu perfil público
        </Link>
        <Link href="/conta" className="underline underline-offset-4">
          Voltar para minha conta
        </Link>
      </p>
    </div>
  );
}
