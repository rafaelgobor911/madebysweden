"use client";

import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useId, useState } from "react";

import type { AccountFormState } from "@/app/(site)/conta/actions";
import { Callout } from "@/components/mbs/callout";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { downscale, UPLOAD_MAX_BYTES } from "@/lib/media/downscale";

type Action = (prev: AccountFormState, form: FormData) => Promise<AccountFormState>;

function Message({ state }: { state: AccountFormState }) {
  if (!state.message) return null;
  return (
    <div aria-live="polite">
      <Callout tone={state.ok ? "success" : "error"} title={state.message} />
    </div>
  );
}

export interface ProfileValues {
  name: string;
  handle: string;
  city: string;
  uf: string;
  bio: string;
}

export function ProfileForm({
  action,
  initial,
  ufs,
}: {
  action: Action;
  initial: ProfileValues;
  ufs: readonly string[];
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = { ...initial, ...state.values };
  const err = state.errors ?? {};
  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <Message state={state} />
      <Field label="Nome" error={err.name}>
        {(p) => <Input {...p} name="name" required maxLength={80} defaultValue={v.name} />}
      </Field>
      <Field label="Apelido" hint="Muda o endereço do seu perfil (/u/apelido)." error={err.handle}>
        {(p) => (
          <Input
            {...p}
            name="handle"
            required
            maxLength={30}
            autoCapitalize="none"
            defaultValue={v.handle}
          />
        )}
      </Field>
      <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
        <Field label="Cidade" hint="Opcional." error={err.city}>
          {(p) => <Input {...p} name="city" maxLength={80} defaultValue={v.city} />}
        </Field>
        <Field label="UF" error={err.uf}>
          {(p) => (
            <NativeSelect {...p} name="uf" defaultValue={v.uf}>
              <option value="">—</option>
              {ufs.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>
      <Field
        label="Sobre você"
        hint="Opcional, até 500 caracteres. Aparece no seu perfil."
        error={err.bio}
      >
        {(p) => <Textarea {...p} name="bio" maxLength={500} defaultValue={v.bio} />}
      </Field>
      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">
        {pending ? "Salvando…" : "Salvar perfil"}
      </Button>
    </form>
  );
}

export interface VehicleValues {
  id?: string;
  modelId: string;
  year: string;
  version: string;
  color: string;
  km: string;
  ownership: "own" | "owned";
  isPrimary: boolean;
}

export function VehicleForm({
  action,
  initial,
  models,
  submitLabel,
}: {
  action: Action;
  initial: VehicleValues;
  models: { family: string; items: { id: string; name: string }[] }[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = { ...initial, ...(state.values as Partial<VehicleValues> | undefined) };
  const err = state.errors ?? {};
  const uid = useId();
  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <Message state={state} />
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field label="Modelo" error={err.modelId}>
          {(p) => (
            <NativeSelect {...p} name="modelId" required defaultValue={v.modelId}>
              <option value="">Escolha</option>
              {models.map((group) => (
                <optgroup key={group.family} label={group.family}>
                  {group.items.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Ano" error={err.year}>
          {(p) => (
            <Input
              {...p}
              name="year"
              inputMode="numeric"
              maxLength={4}
              required
              defaultValue={v.year}
            />
          )}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Versão ou motor" hint="Ex.: T8 Inscription." error={err.version}>
          {(p) => <Input {...p} name="version" maxLength={60} defaultValue={v.version} />}
        </Field>
        <Field label="Cor" error={err.color}>
          {(p) => <Input {...p} name="color" maxLength={40} defaultValue={v.color} />}
        </Field>
        <Field label="Quilometragem" hint="Opcional. Aparece no perfil." error={err.km}>
          {(p) => <Input {...p} name="km" inputMode="numeric" maxLength={9} defaultValue={v.km} />}
        </Field>
      </div>
      <fieldset className="grid gap-1">
        <legend className="mb-1 text-sm font-bold">Situação</legend>
        <div className="flex flex-wrap gap-x-6">
          {(
            [
              ["own", "Tenho"],
              ["owned", "Já tive"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name="ownership"
                value={value}
                defaultChecked={v.ownership === value}
                className="size-5 accent-primary"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex min-h-11 items-center gap-2" htmlFor={`${uid}-primary`}>
        <input
          id={`${uid}-primary`}
          type="checkbox"
          name="isPrimary"
          defaultChecked={v.isPrimary}
          className="size-5 accent-primary"
        />
        Carro principal (aparece ao lado do seu nome)
      </label>
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Salvando…" : submitLabel}
      </Button>
    </form>
  );
}

/** Sends photos (one request each, downsized first) and refreshes the page. */
export function PhotoUploader({
  kind,
  vehicleId,
  label,
  multiple = false,
  alt = "",
}: {
  kind: "avatar" | "garage";
  vehicleId?: string;
  label: string;
  multiple?: boolean;
  alt?: string;
}) {
  const router = useRouter();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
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
        form.set("kind", kind);
        if (vehicleId) form.set("vehicleId", vehicleId);
        if (alt) form.set("alt", alt);
        const res = await fetch("/conta/fotos", { method: "POST", body: form });
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(json.error ?? "Não foi possível enviar a foto.");
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível enviar a foto.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-1.5">
      <label
        htmlFor={id}
        className="inline-flex h-11 cursor-pointer items-center gap-2 justify-self-start border-2 border-foreground px-4 font-bold hover:bg-granite has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
      >
        <Upload className="size-4" aria-hidden />
        {busy ? "Enviando…" : label}
        <input
          id={id}
          type="file"
          accept="image/*"
          multiple={multiple}
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            void upload(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      <p className="text-meta text-muted-foreground">
        JPEG, PNG ou HEIC. A localização e os outros dados da foto são apagados.
      </p>
      {error && (
        <p role="alert" className="text-meta font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
