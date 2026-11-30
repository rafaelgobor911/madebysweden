"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";

import type { ForumFormState } from "@/app/(site)/forum/actions";
import { Callout } from "@/components/mbs/callout";
import { Honeypot } from "@/components/security/honeypot";
import { Turnstile } from "@/components/security/turnstile";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import type { BodyDoc } from "@/lib/content/body";
import type { TopicKind } from "@/lib/forum/queries";

import { clearDraft } from "./draft";
import { ForumEditor } from "./lazy-editor";

type Action = (prev: ForumFormState, form: FormData) => Promise<ForumFormState>;

export interface TopicValues {
  categoryId: string;
  kind: TopicKind;
  title: string;
  modelId: string;
  year: string;
  engine: string;
  km: string;
  eventStartsAt: string;
  eventPlace: string;
}

const KINDS: { id: TopicKind; label: string; hint: string }[] = [
  { id: "discussion", label: "Discussão", hint: "Conversa, opinião, experiência." },
  {
    id: "question",
    label: "Pergunta técnica",
    hint: "Uma resposta pode ser marcada como solução.",
  },
  { id: "project", label: "Projeto", hint: "Diário com as atualizações do seu carro." },
  { id: "event", label: "Evento", hint: "Encontro ou passeio, com data e local." },
];

export function TopicForm({
  action,
  initial,
  body,
  sections,
  models,
  garage,
  canChangeCategory,
  draftKey,
  submitLabel,
  cancelHref,
  reviewNote,
  turnstileSiteKey,
}: {
  action: Action;
  initial: TopicValues;
  body: BodyDoc;
  sections: { id: string; name: string; categories: { id: string; name: string }[] }[];
  models: { family: string; items: { id: string; name: string }[] }[];
  garage: {
    id: string;
    label: string;
    modelId: string;
    year: number;
    version: string | null;
    km: number | null;
  }[];
  canChangeCategory: boolean;
  draftKey?: string;
  submitLabel: string;
  cancelHref: string;
  reviewNote?: string | null;
  turnstileSiteKey?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = { ...initial, ...(state.values as Partial<TopicValues> | undefined) };
  const err = state.fieldErrors ?? {};
  const [kind, setKind] = useState<TopicKind>(v.kind);
  const [car, setCar] = useState({ modelId: v.modelId, year: v.year, engine: v.engine, km: v.km });
  const bodyLabel = useId();
  const kindLabel = useId();
  const categoryName = sections
    .flatMap((s) => s.categories)
    .find((c) => c.id === v.categoryId)?.name;

  return (
    <form
      action={formAction}
      onSubmit={() => clearDraft(draftKey)}
      className="relative grid max-w-[44rem] gap-6"
      noValidate
    >
      <Honeypot />
      {(state.error || Object.keys(err).length > 0) && (
        <div aria-live="polite">
          <Callout tone="error" title={state.error ?? "Confira os campos destacados."} />
        </div>
      )}

      {canChangeCategory ? (
        <Field label="Área do fórum" error={err.categoryId}>
          {(p) => (
            <NativeSelect {...p} name="categoryId" required defaultValue={v.categoryId}>
              <option value="">Escolha</option>
              {sections.map((s) => (
                <optgroup key={s.id} label={s.name}>
                  {s.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          )}
        </Field>
      ) : (
        <div className="grid gap-1.5">
          <p className="text-sm font-bold">Área do fórum</p>
          <p>{categoryName}</p>
          <input type="hidden" name="categoryId" value={v.categoryId} />
        </div>
      )}

      <fieldset className="grid gap-2" aria-describedby={err.kind ? `${kindLabel}-e` : undefined}>
        <legend id={kindLabel} className="mb-1 text-sm font-bold">
          Tipo de tópico
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {KINDS.map((k) => (
            <label
              key={k.id}
              className="flex min-h-11 cursor-pointer items-start gap-3 border border-input p-3 has-[:checked]:border-2 has-[:checked]:border-foreground has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring"
            >
              <input
                type="radio"
                name="kind"
                value={k.id}
                checked={kind === k.id}
                onChange={() => setKind(k.id)}
                className="mt-1 size-4 accent-[var(--primary)]"
              />
              <span className="grid gap-0.5">
                <span className="font-bold">{k.label}</span>
                <span className="text-meta text-muted-foreground">{k.hint}</span>
              </span>
            </label>
          ))}
        </div>
        {err.kind && (
          <p id={`${kindLabel}-e`} className="text-meta font-medium text-destructive">
            {err.kind}
          </p>
        )}
      </fieldset>

      <Field label="Título" error={err.title} hint="Seja específico: modelo, ano e o que acontece.">
        {(p) => <Input {...p} name="title" required maxLength={150} defaultValue={v.title} />}
      </Field>

      <div className="grid gap-1.5">
        <p id={bodyLabel} className="text-sm font-bold">
          Texto
        </p>
        <ForumEditor initial={body} labelId={bodyLabel} draftKey={draftKey} />
      </div>

      {kind === "event" && (
        <fieldset className="grid gap-4 border-2 border-foreground p-4 sm:grid-cols-2">
          <legend className="px-1 text-sm font-bold">Evento</legend>
          <Field label="Data e hora (horário de Brasília)" error={err.eventStartsAt}>
            {(p) => (
              <Input
                {...p}
                type="datetime-local"
                name="eventStartsAt"
                defaultValue={v.eventStartsAt}
              />
            )}
          </Field>
          <Field label="Local" error={err.eventPlace} hint="Cidade e ponto de encontro.">
            {(p) => <Input {...p} name="eventPlace" maxLength={160} defaultValue={v.eventPlace} />}
          </Field>
        </fieldset>
      )}

      <fieldset className="grid gap-4 border border-border p-4">
        <legend className="px-1 text-sm font-bold">Sobre o carro (opcional)</legend>
        <p className="text-meta text-muted-foreground">
          Ajuda quem procura o mesmo problema e coloca o tópico na página do modelo.
        </p>
        {garage.length > 0 && (
          <Field label="Usar um carro da sua garagem">
            {(p) => (
              <NativeSelect
                {...p}
                defaultValue=""
                onChange={(e) => {
                  const g = garage.find((x) => x.id === e.target.value);
                  if (g)
                    setCar({
                      modelId: g.modelId,
                      year: String(g.year),
                      engine: g.version ?? "",
                      km: g.km !== null ? String(g.km) : "",
                    });
                }}
              >
                <option value="">Escolha</option>
                {garage.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Modelo" error={err.modelId}>
            {(p) => (
              <NativeSelect
                {...p}
                name="modelId"
                value={car.modelId}
                onChange={(e) => setCar({ ...car, modelId: e.target.value })}
              >
                <option value="">Nenhum</option>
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
          <Field label="Ano" error={err.year}>
            {(p) => (
              <Input
                {...p}
                name="year"
                inputMode="numeric"
                maxLength={4}
                value={car.year}
                onChange={(e) => setCar({ ...car, year: e.target.value })}
              />
            )}
          </Field>
          <Field label="Motor ou versão" error={err.engine} hint="Ex.: T8, 2.0 turbo, B5254T">
            {(p) => (
              <Input
                {...p}
                name="engine"
                maxLength={60}
                value={car.engine}
                onChange={(e) => setCar({ ...car, engine: e.target.value })}
              />
            )}
          </Field>
          <Field label="Quilometragem" error={err.km}>
            {(p) => (
              <Input
                {...p}
                name="km"
                inputMode="numeric"
                value={car.km}
                onChange={(e) => setCar({ ...car, km: e.target.value })}
              />
            )}
          </Field>
        </div>
      </fieldset>

      {reviewNote && <Callout title={reviewNote} />}
      <Turnstile siteKey={turnstileSiteKey} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
        <Link href={cancelHref} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
