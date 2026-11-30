"use client";

import { cn } from "cn";
import { ExternalLink, Sparkles } from "lucide-react";
import { useActionState, useRef, useState, useTransition } from "react";

import { Callout } from "@/components/mbs/callout";
import { Button } from "@/components/ui/button";
import { FIELD, Input, NativeSelect, Textarea } from "@/components/ui/input";
import type { PostFormState } from "@/app/admin/(painel)/posts/actions";
import { type BodyDoc, bodyToText } from "@/lib/content/body";

import { Editor } from "./editor";
import { MediaPicker, type PickedMedia } from "./media-picker";

const TYPE_LABEL = {
  news: "Notícia",
  feature: "Matéria",
  guide: "Guia",
  page: "Página institucional",
} as const;
const TYPE_PATH = {
  news: "/noticias/",
  feature: "/materias/",
  guide: "/guias/",
  page: "/",
} as const;
const STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho",
  in_review: "Em revisão",
  scheduled: "Agendado",
  published: "Publicado",
  archived: "Arquivado",
};

export interface PostFormValues {
  id: string;
  type: keyof typeof TYPE_LABEL;
  status: string;
  title: string;
  slug: string;
  dek: string;
  body: BodyDoc;
  categoryId: string;
  tagIds: string[];
  modelIds: string[];
  featured: PickedMedia | null;
  social: PickedMedia | null;
  seoTitle: string;
  seoDescription: string;
  credit: string;
  sourceName: string;
  sourceUrl: string;
  isPressRelease: boolean;
  isFeatured: boolean;
  appliesModels: string;
  appliesYears: string;
  appliesEngines: string;
  reviewedAt: string;
  scheduledFor: string;
  scheduledLabel: string | null;
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p
          id={`${id}-note`}
          className={cn(
            "text-meta",
            error ? "font-medium text-destructive" : "text-muted-foreground",
          )}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

function MediaField({
  name,
  label,
  what,
  value,
  onChange,
}: {
  name: string;
  label: string;
  /** Completes the button names: "Escolher imagem destacada". */
  what: string;
  value: PickedMedia | null;
  onChange: (v: PickedMedia | null) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-2">
      <p className="text-sm font-bold">{label}</p>
      <input type="hidden" name={name} value={value?.media.id ?? ""} />
      {value?.preview ? (
        <img
          src={value.preview}
          alt={value.media.alt}
          className="aspect-[3/2] w-full bg-granite object-cover"
        />
      ) : (
        <div className="flex aspect-[3/2] items-center justify-center bg-granite text-meta text-muted-foreground">
          Sem imagem
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
          {value ? `Trocar ${what}` : `Escolher ${what}`}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            Remover {what}
          </Button>
        )}
      </div>
      <MediaPicker
        open={open}
        onClose={() => setOpen(false)}
        onSelect={(items) => onChange(items[0] ?? null)}
      />
    </div>
  );
}

function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span
      className={cn(
        "text-[0.8125rem] tabular-nums",
        value.length > max ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {value.length}/{max}
    </span>
  );
}

export interface SuggestInput {
  title: string;
  dek: string;
  text: string;
}

export interface SuggestResult {
  categoryId?: string;
  tagIds?: string[];
  modelIds?: string[];
  error?: string;
}

/** The post editor: text on the left, publishing and metadata on the right. */
export function PostForm({
  values,
  action,
  categories,
  tags,
  models,
  layout = "split",
  suggest,
}: {
  values: PostFormValues;
  action: (prev: PostFormState, form: FormData) => Promise<PostFormState>;
  categories: { id: string; name: string }[];
  tags: { id: string; name: string }[];
  models: { id: string; name: string; family: string }[];
  /** "stacked": one column, publishing first (the release review screen, next to the original). */
  layout?: "split" | "stacked";
  /** Suggests category, tags and models with Claude; absent when the AI is not configured. */
  suggest?: (input: SuggestInput) => Promise<SuggestResult>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const [categoryId, setCategoryId] = useState(values.categoryId);
  const [tagIds, setTagIds] = useState(values.tagIds);
  const [modelIds, setModelIds] = useState(values.modelIds);
  const [suggesting, startSuggest] = useTransition();
  const [suggestNote, setSuggestNote] = useState<{ ok: boolean; text: string } | null>(null);
  const toggle = (list: string[], id: string, on: boolean) =>
    on ? [...new Set([...list, id])] : list.filter((x) => x !== id);

  const runSuggest = () => {
    if (!suggest || !formRef.current) return;
    const field = (name: string) =>
      (formRef.current?.elements.namedItem(name) as HTMLInputElement | null)?.value ?? "";
    let text = "";
    try {
      text = bodyToText(JSON.parse(field("body")) as BodyDoc);
    } catch {
      text = "";
    }
    startSuggest(async () => {
      const result = await suggest({ title: field("title"), dek: field("dek"), text });
      if (result.error) return setSuggestNote({ ok: false, text: result.error });
      const parts: string[] = [];
      const cat = categories.find((c) => c.id === result.categoryId);
      if (cat && !categoryId) {
        setCategoryId(cat.id);
        parts.push(`categoria ${cat.name}`);
      } else if (cat && cat.id !== categoryId) {
        parts.push(`a categoria ${cat.name} (a atual foi mantida)`);
      }
      const newTags = (result.tagIds ?? []).filter((id) => !tagIds.includes(id));
      const newModels = (result.modelIds ?? []).filter((id) => !modelIds.includes(id));
      if (newTags.length) {
        setTagIds((cur) => [...new Set([...cur, ...newTags])]);
        parts.push(`tags ${newTags.map((id) => tags.find((t) => t.id === id)?.name).join(", ")}`);
      }
      if (newModels.length) {
        setModelIds((cur) => [...new Set([...cur, ...newModels])]);
        parts.push(
          `modelos ${newModels.map((id) => models.find((m) => m.id === id)?.name).join(", ")}`,
        );
      }
      setSuggestNote(
        parts.length
          ? { ok: true, text: `Sugerido: ${parts.join("; ")}. Desmarque o que não servir.` }
          : { ok: true, text: "Nada a acrescentar: a classificação atual já cobre o texto." },
      );
    });
  };
  const [type, setType] = useState(values.type);
  const [featured, setFeatured] = useState(values.featured);
  const [social, setSocial] = useState(values.social);
  const [seoTitle, setSeoTitle] = useState(values.seoTitle);
  const [seoDescription, setSeoDescription] = useState(values.seoDescription);
  const [modelFilter, setModelFilter] = useState("");
  const status = state.status ?? values.status;
  const slug = state.slug ?? values.slug;
  const livePath = state.path ?? `${TYPE_PATH[values.type]}${values.slug}`;
  const isLive = status === "published";
  const err = state.errors ?? {};

  return (
    <form
      ref={formRef}
      action={formAction}
      className={cn("grid gap-8", layout === "split" && "xl:grid-cols-[minmax(0,1fr)_22rem]")}
    >
      <div className="grid min-w-0 content-start gap-6">
        {state.message && (
          <div aria-live="polite" key={state.at}>
            <Callout tone={state.ok ? "success" : "error"} title={state.message}>
              {state.ok && isLive && (
                <a
                  href={livePath}
                  className="inline-flex items-center gap-1 font-bold underline underline-offset-4"
                >
                  Ver no site <ExternalLink className="size-4" aria-hidden />
                </a>
              )}
            </Callout>
          </div>
        )}
        <Field id="title" label="Título" error={err.title}>
          <input
            id="title"
            name="title"
            defaultValue={values.title === "Sem título" ? "" : values.title}
            required
            maxLength={200}
            aria-invalid={err.title ? true : undefined}
            className={cn(
              FIELD,
              "h-auto min-h-14 py-2 text-[1.5rem] font-extrabold tracking-[-0.02em]",
            )}
          />
        </Field>
        <Field
          id="dek"
          label="Linha fina"
          hint="Uma ou duas frases que resumem o texto (aparece abaixo do título)."
          error={err.dek}
        >
          <Textarea
            id="dek"
            name="dek"
            defaultValue={values.dek}
            maxLength={300}
            className="min-h-20"
          />
        </Field>
        <div className="grid gap-1.5">
          <p id="body-label" className="text-sm font-bold">
            Texto
          </p>
          <Editor name="body" initial={values.body} labelId="body-label" />
          {err.body && <p className="text-meta font-medium text-destructive">{err.body}</p>}
        </div>

        {type === "guide" && (
          <fieldset className="grid gap-4 border-2 border-foreground p-4">
            <legend className="px-1 font-bold">Guia técnico</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="appliesModels" label="Modelos">
                <Input
                  id="appliesModels"
                  name="appliesModels"
                  defaultValue={values.appliesModels}
                  placeholder="XC60 e XC90 T8"
                />
              </Field>
              <Field id="appliesYears" label="Anos">
                <Input
                  id="appliesYears"
                  name="appliesYears"
                  defaultValue={values.appliesYears}
                  placeholder="2016 a 2024"
                />
              </Field>
              <Field id="appliesEngines" label="Motores">
                <Input
                  id="appliesEngines"
                  name="appliesEngines"
                  defaultValue={values.appliesEngines}
                  placeholder="T8"
                />
              </Field>
            </div>
            <Field id="reviewedAt" label="Última revisão" error={err.reviewedAt}>
              <Input
                id="reviewedAt"
                name="reviewedAt"
                type="date"
                defaultValue={values.reviewedAt}
                className="max-w-56"
              />
            </Field>
          </fieldset>
        )}

        <fieldset className="grid gap-4 border border-border p-4">
          <legend className="px-1 font-bold">Busca e redes sociais</legend>
          <Field
            id="seoTitle"
            label="Título para o Google"
            hint="Se vazio, usa o título do texto."
            error={err.seoTitle}
          >
            <Input
              id="seoTitle"
              name="seoTitle"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
            />
          </Field>
          <Counter value={seoTitle} max={70} />
          <Field
            id="seoDescription"
            label="Descrição para o Google"
            hint="Se vazia, usa a linha fina."
            error={err.seoDescription}
          >
            <Textarea
              id="seoDescription"
              name="seoDescription"
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              className="min-h-20"
            />
          </Field>
          <Counter value={seoDescription} max={170} />
          <MediaField
            name="socialMediaId"
            label="Imagem para redes sociais (se vazia, usa a destacada)"
            what="imagem para redes"
            value={social}
            onChange={setSocial}
          />
        </fieldset>
      </div>

      <aside
        className={cn(
          "grid content-start gap-6",
          layout === "split" ? "xl:sticky xl:top-4 xl:self-start" : "order-first",
        )}
      >
        <section aria-labelledby="pub-title" className="grid gap-3 border-2 border-foreground p-4">
          <h2 id="pub-title" className="text-heading">
            Publicação
          </h2>
          <p className="text-meta">
            Situação: <strong>{STATUS_LABEL[status] ?? status}</strong>
            {status === "scheduled" && values.scheduledLabel && !state.status
              ? ` para ${values.scheduledLabel}`
              : ""}
          </p>
          {isLive && (
            <a
              href={livePath}
              className="inline-flex items-center gap-1 text-meta font-bold text-primary underline underline-offset-4"
            >
              {livePath} <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
          <div className="grid gap-2">
            <Button type="submit" name="action" value="publish" disabled={pending} size="lg">
              {isLive ? "Atualizar publicação" : "Publicar agora"}
            </Button>
            <Button type="submit" name="action" value="save" variant="outline" disabled={pending}>
              Salvar
            </Button>
            {!isLive && status !== "in_review" && (
              <Button
                type="submit"
                name="action"
                value="review"
                variant="secondary"
                disabled={pending}
              >
                Enviar para revisão
              </Button>
            )}
          </div>
          <div className="grid gap-2 border-t border-border pt-3">
            <Field
              id="scheduledFor"
              label="Agendar para (horário de Brasília)"
              error={err.scheduledFor}
            >
              <Input
                id="scheduledFor"
                name="scheduledFor"
                type="datetime-local"
                defaultValue={values.scheduledFor}
              />
            </Field>
            <Button
              type="submit"
              name="action"
              value="schedule"
              variant="outline"
              disabled={pending}
            >
              Agendar
            </Button>
          </div>
          {(isLive || status === "scheduled") && (
            <Button
              type="submit"
              name="action"
              value="unpublish"
              variant="destructive"
              disabled={pending}
              className="mt-1"
            >
              {isLive ? "Despublicar" : "Cancelar agendamento"}
            </Button>
          )}
          {pending && (
            <p role="status" className="text-meta text-muted-foreground">
              Salvando…
            </p>
          )}
        </section>

        <section aria-label="Classificação" className="grid gap-4">
          {suggest && (
            <div className="grid gap-2 border border-border p-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={runSuggest}
                disabled={suggesting}
                className="justify-self-start"
              >
                <Sparkles aria-hidden />
                {suggesting ? "Sugerindo…" : "Sugerir categoria, tags e modelos"}
              </Button>
              <p className="text-meta text-muted-foreground">
                O Claude lê o título e o texto e marca o que se aplica. Você confere antes de
                salvar.
              </p>
              {suggestNote && (
                <p
                  role="status"
                  className={cn("text-meta font-medium", !suggestNote.ok && "text-destructive")}
                >
                  {suggestNote.text}
                </p>
              )}
            </div>
          )}
          <Field id="type" label="Tipo">
            <NativeSelect
              id="type"
              name="type"
              value={type}
              onChange={(e) => setType(e.target.value as PostFormValues["type"])}
            >
              {Object.entries(TYPE_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="slug" label="Endereço" hint={`${TYPE_PATH[type]}${slug}`} error={err.slug}>
            <Input
              id="slug"
              name="slug"
              defaultValue={values.slug.startsWith("rascunho-") ? "" : values.slug}
              placeholder="gerado a partir do título"
            />
          </Field>
          {type !== "page" && (
            <Field id="categoryId" label="Categoria">
              <NativeSelect
                id="categoryId"
                name="categoryId"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">Sem categoria</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
          <MediaField
            name="featuredMediaId"
            label="Imagem destacada"
            what="imagem destacada"
            value={featured}
            onChange={setFeatured}
          />
          <Field id="credit" label="Crédito da imagem" hint='Ex.: "Foto: Volvo Cars / divulgação"'>
            <Input id="credit" name="credit" defaultValue={values.credit} />
          </Field>
        </section>

        {type !== "page" && (
          <>
            <fieldset className="grid gap-1">
              <legend className="mb-1 text-sm font-bold">Tags</legend>
              <div className="flex flex-wrap gap-x-4">
                {tags.map((t) => (
                  <label key={t.id} className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      name="tagIds"
                      value={t.id}
                      checked={tagIds.includes(t.id)}
                      onChange={(e) => setTagIds((cur) => toggle(cur, t.id, e.target.checked))}
                      className="size-5 accent-primary"
                    />
                    {t.name}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-bold">Modelos relacionados</legend>
              <label htmlFor="model-filter" className="sr-only">
                Filtrar modelos
              </label>
              <Input
                id="model-filter"
                placeholder="Filtrar: XC60, EX30…"
                value={modelFilter}
                onChange={(e) => setModelFilter(e.target.value)}
              />
              <div className="grid max-h-56 grid-cols-2 overflow-y-auto border border-border p-2">
                {models.map((m) => (
                  <label
                    key={m.id}
                    className={cn(
                      "flex min-h-10 items-center gap-2",
                      modelFilter &&
                        !m.name.toLowerCase().includes(modelFilter.toLowerCase()) &&
                        "hidden",
                    )}
                  >
                    <input
                      type="checkbox"
                      name="modelIds"
                      value={m.id}
                      checked={modelIds.includes(m.id)}
                      onChange={(e) => setModelIds((cur) => toggle(cur, m.id, e.target.checked))}
                      className="size-5 accent-primary"
                    />
                    {m.name}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="grid gap-3 border border-border p-4">
              <legend className="px-1 text-sm font-bold">Fonte e destaque</legend>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  name="isPressRelease"
                  defaultChecked={values.isPressRelease}
                  className="size-5 accent-primary"
                />
                Press release
              </label>
              <Field id="sourceName" label="Nome da fonte">
                <Input
                  id="sourceName"
                  name="sourceName"
                  defaultValue={values.sourceName}
                  placeholder="Volvo Cars Global"
                />
              </Field>
              <Field id="sourceUrl" label="Link da fonte" error={err.sourceUrl}>
                <Input
                  id="sourceUrl"
                  name="sourceUrl"
                  type="url"
                  defaultValue={values.sourceUrl}
                  placeholder="https://"
                />
              </Field>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  name="featured"
                  defaultChecked={values.isFeatured}
                  className="size-5 accent-primary"
                />
                Destaque principal da home
              </label>
            </fieldset>
          </>
        )}
      </aside>
    </form>
  );
}
