"use client";

import { ImagePlus, Plus, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useId, useState } from "react";

import type { PartFormState } from "@/app/(site)/pecas/actions";
import { Callout } from "@/components/mbs/callout";
import { Honeypot } from "@/components/security/honeypot";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { downscale, UPLOAD_MAX_BYTES } from "@/lib/media/downscale";
import { CONDITIONS, PART_LIMITS, UFS } from "@/lib/parts/rules";

type Action = (prev: PartFormState, form: FormData) => Promise<PartFormState>;

export interface PartValues {
  title: string;
  categoryId: string;
  condition: string;
  price: string;
  negotiable: boolean;
  partNumber: string;
  city: string;
  uf: string;
  whatsapp: string;
  email: string;
  description: string;
  fits: { modelId: string; yearFrom: string; yearTo: string }[];
  photos: { id: string; src: string | null }[];
}

export function PartForm({
  action,
  initial,
  categories,
  models,
  submitLabel,
  cancelHref,
}: {
  action: Action;
  initial: PartValues;
  categories: { id: string; name: string }[];
  models: { family: string; items: { id: string; name: string }[] }[];
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const err = state.fieldErrors ?? {};
  const v = state.values;
  const [fits, setFits] = useState(
    initial.fits.length ? initial.fits : [{ modelId: "", yearFrom: "", yearTo: "" }],
  );
  const [photos, setPhotos] = useState(initial.photos);
  const [negotiable, setNegotiable] = useState(initial.negotiable);
  const [uploading, setUploading] = useState(0);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileId = useId();
  const fitsId = useId();

  async function upload(files: File[]) {
    setPhotoError(null);
    for (const file of files.slice(0, PART_LIMITS.photos - photos.length)) {
      setUploading((n) => n + 1);
      try {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name}: não é uma imagem.`);
        if (file.size > UPLOAD_MAX_BYTES) throw new Error(`${file.name}: passa de 20 MB.`);
        let blob: Blob = file;
        try {
          blob = await downscale(file);
        } catch {
          // HEIC and others the browser cannot draw go as they are.
        }
        const form = new FormData();
        form.set("file", blob, file.name.replace(/\.\w+$/, ".jpg"));
        form.set("alt", "Foto do anúncio");
        const res = await fetch("/pecas/fotos", { method: "POST", body: form });
        const out = (await res.json().catch(() => ({}))) as {
          id?: string;
          src?: string;
          error?: string;
        };
        if (!res.ok || !out.id) throw new Error(out.error ?? "Não foi possível enviar a foto.");
        setPhotos((list) => [...list, { id: out.id!, src: out.src ?? null }]);
      } catch (e) {
        setPhotoError(e instanceof Error ? e.message : "Não foi possível enviar a foto.");
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  const val = (key: keyof PartValues) =>
    (v?.[key] as string | undefined) ?? (initial[key] as string);

  return (
    <form action={formAction} className="relative grid max-w-[44rem] gap-6" noValidate>
      <Honeypot />
      {(state.error || Object.keys(err).length > 0) && (
        <div aria-live="polite">
          <Callout tone="error" title={state.error ?? "Confira os campos destacados."} />
        </div>
      )}

      <Field
        label="Título"
        error={err.title}
        hint='Ex.: Rodas 19" originais com pneus, XC60 2ª geração'
      >
        {(p) => <Input {...p} name="title" required maxLength={120} defaultValue={val("title")} />}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Categoria" error={err.categoryId}>
          {(p) => (
            <NativeSelect {...p} name="categoryId" required defaultValue={val("categoryId")}>
              <option value="">Escolha</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Estado da peça" error={err.condition}>
          {(p) => (
            <NativeSelect {...p} name="condition" required defaultValue={val("condition")}>
              <option value="">Escolha</option>
              {Object.entries(CONDITIONS).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>

      <fieldset className="grid gap-3" aria-describedby={err.fits ? `${fitsId}-e` : undefined}>
        <legend className="mb-1 text-sm font-bold">Serve em</legend>
        {fits.map((f, i) => (
          <div key={i} className="grid grid-cols-[1fr_5.5rem_5.5rem_auto] items-end gap-2">
            <Field label={i === 0 ? "Modelo" : `Modelo ${i + 1}`}>
              {(p) => (
                <NativeSelect
                  {...p}
                  name="fit_model"
                  value={f.modelId}
                  onChange={(e) =>
                    setFits(fits.map((x, j) => (j === i ? { ...x, modelId: e.target.value } : x)))
                  }
                >
                  <option value="">Escolha</option>
                  {models.map((g) => (
                    <optgroup key={g.family} label={g.family}>
                      {g.items.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field
              label={
                <>
                  De (ano)
                  {i > 0 && <span className="sr-only">, modelo {i + 1}</span>}
                </>
              }
            >
              {(p) => (
                <Input
                  {...p}
                  name="fit_from"
                  inputMode="numeric"
                  maxLength={4}
                  value={f.yearFrom}
                  onChange={(e) =>
                    setFits(fits.map((x, j) => (j === i ? { ...x, yearFrom: e.target.value } : x)))
                  }
                />
              )}
            </Field>
            <Field
              label={
                <>
                  Até (ano)
                  {i > 0 && <span className="sr-only">, modelo {i + 1}</span>}
                </>
              }
            >
              {(p) => (
                <Input
                  {...p}
                  name="fit_to"
                  inputMode="numeric"
                  maxLength={4}
                  value={f.yearTo}
                  onChange={(e) =>
                    setFits(fits.map((x, j) => (j === i ? { ...x, yearTo: e.target.value } : x)))
                  }
                />
              )}
            </Field>
            <button
              type="button"
              aria-label={`Tirar o modelo ${i + 1}`}
              disabled={fits.length === 1}
              onClick={() => setFits(fits.filter((_, j) => j !== i))}
              className="inline-flex size-11 items-center justify-center hover:bg-granite disabled:opacity-30"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        ))}
        {fits.length < PART_LIMITS.models && (
          <button
            type="button"
            onClick={() => setFits([...fits, { modelId: "", yearFrom: "", yearTo: "" }])}
            className={buttonVariants({ variant: "ghost", className: "justify-self-start" })}
          >
            <Plus aria-hidden /> Outro modelo
          </button>
        )}
        <p className="text-meta text-muted-foreground">
          Anos opcionais. Deixe em branco se servir em todos.
        </p>
        {err.fits && (
          <p id={`${fitsId}-e`} className="text-meta font-medium text-destructive">
            {err.fits}
          </p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Preço (R$)" error={err.price} hint="Ex.: 1.250 ou 89,90">
          {(p) => (
            <Input
              {...p}
              name="price"
              inputMode="decimal"
              disabled={negotiable}
              defaultValue={val("price")}
            />
          )}
        </Field>
        <label className="flex min-h-11 items-center gap-3 sm:self-end">
          <input
            type="checkbox"
            name="negotiable"
            checked={negotiable}
            onChange={(e) => setNegotiable(e.target.checked)}
            className="size-5 accent-primary"
          />
          Preço a combinar
        </label>
        <Field label="Part number (opcional)" error={err.partNumber}>
          {(p) => (
            <Input {...p} name="partNumber" maxLength={60} defaultValue={val("partNumber")} />
          )}
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field label="Cidade" error={err.city}>
          {(p) => <Input {...p} name="city" required maxLength={80} defaultValue={val("city")} />}
        </Field>
        <Field label="UF" error={err.uf}>
          {(p) => (
            <NativeSelect {...p} name="uf" required defaultValue={val("uf")}>
              <option value="">UF</option>
              {UFS.map((uf) => (
                <option key={uf}>{uf}</option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>

      <Field
        label="Descrição"
        error={err.description}
        hint="Estado, defeitos, o que acompanha, retirada ou envio."
      >
        {(p) => (
          <Textarea
            {...p}
            name="description"
            required
            maxLength={PART_LIMITS.description}
            defaultValue={val("description")}
            className="min-h-40"
          />
        )}
      </Field>

      <fieldset className="grid gap-3">
        <legend className="mb-1 text-sm font-bold">
          Fotos ({photos.length} de {PART_LIMITS.photos})
        </legend>
        {photos.length > 0 && (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((ph, i) => (
              <li key={ph.id} className="relative">
                <input type="hidden" name="photo" value={ph.id} />
                {ph.src ? (
                  <img
                    src={ph.src}
                    alt={i === 0 ? "Foto de capa do anúncio" : `Foto ${i + 1} do anúncio`}
                    className="aspect-square w-full bg-granite object-cover"
                  />
                ) : (
                  <div className="aspect-square bg-granite" />
                )}
                <button
                  type="button"
                  aria-label={`Tirar a foto ${i + 1}`}
                  onClick={() => setPhotos(photos.filter((x) => x.id !== ph.id))}
                  className="absolute top-1 right-1 inline-flex size-11 items-center justify-center bg-background/90 hover:bg-background"
                >
                  <X className="size-5" aria-hidden />
                </button>
                {i === 0 && (
                  <span className="absolute bottom-1 left-1 bg-foreground px-1.5 text-[0.75rem] font-bold text-background">
                    Capa
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {photos.length < PART_LIMITS.photos && (
          <label
            htmlFor={fileId}
            className="inline-flex h-11 cursor-pointer items-center gap-2 justify-self-start border-2 border-foreground px-4 font-bold hover:bg-granite has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
          >
            <ImagePlus className="size-4" aria-hidden />
            {uploading ? "Enviando…" : "Enviar fotos"}
            <input
              id={fileId}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              disabled={uploading > 0}
              onChange={(e) => {
                void upload(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </label>
        )}
        <p className="text-meta text-muted-foreground">
          A primeira é a capa. A localização e os outros dados das fotos são apagados.
        </p>
        {photoError && (
          <p role="alert" className="text-meta font-medium text-destructive">
            {photoError}
          </p>
        )}
      </fieldset>

      <fieldset className="grid gap-4 border border-border p-4 sm:grid-cols-2">
        <legend className="px-1 text-sm font-bold">Contato</legend>
        <p className="text-meta text-muted-foreground sm:col-span-2">
          Aparece só para quem tem conta no site. Informe pelo menos um.
        </p>
        <Field label="WhatsApp" error={err.whatsapp} hint="Com DDD. Ex.: (41) 99999-0000">
          {(p) => (
            <Input
              {...p}
              name="whatsapp"
              type="tel"
              autoComplete="tel"
              defaultValue={val("whatsapp")}
            />
          )}
        </Field>
        <Field label="E-mail" error={err.email}>
          {(p) => (
            <Input
              {...p}
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={val("email")}
            />
          )}
        </Field>
      </fieldset>

      <Callout tone="warning" title="O Made by Sweden não intermedeia negociações">
        O site só põe compradores e vendedores em contato. Combine pagamento e entrega diretamente
        com quem compra, de preferência pessoalmente.
      </Callout>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending || uploading > 0}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
        <Link href={cancelHref} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
