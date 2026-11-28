"use client";

import { cn } from "cn";
import { Check, Upload } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Media } from "@/lib/content/queries";
import { downscale, UPLOAD_MAX_BYTES } from "@/lib/media/downscale";

const noop = () => () => {};

export interface PickedMedia {
  media: Media;
  preview: string | null;
}

/** Sends one image (downsized in the browser first) and returns the stored media. */
export async function uploadImage(
  file: File,
  meta: { alt: string; credit?: string; caption?: string; sourceUrl?: string },
): Promise<PickedMedia> {
  if (!file.type.startsWith("image/")) throw new Error(`${file.name}: não é uma imagem.`);
  if (file.size > UPLOAD_MAX_BYTES) throw new Error(`${file.name}: passa de 20 MB.`);
  let blob: Blob = file;
  try {
    blob = await downscale(file);
  } catch {
    // HEIC and other formats the browser cannot draw go as they are; the server converts them.
  }
  const form = new FormData();
  form.set("file", blob, file.name.replace(/\.\w+$/, ".jpg"));
  form.set("alt", meta.alt);
  if (meta.credit) form.set("credit", meta.credit);
  if (meta.caption) form.set("caption", meta.caption);
  if (meta.sourceUrl) form.set("sourceUrl", meta.sourceUrl);
  const res = await fetch("/admin/midia/upload", { method: "POST", body: form });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Não foi possível enviar a imagem.");
  return json as PickedMedia;
}

/** Upload form used by the picker and by the media page. */
export function UploadForm({
  onUploaded,
  compact = false,
}: {
  onUploaded: (m: PickedMedia) => void;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Several pickers live on the editor page: ids must be unique.
  const uid = useId();

  return (
    <form
      ref={formRef}
      className={cn("grid gap-3", !compact && "border-2 border-foreground p-4")}
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const files = (data.getAll("file") as File[]).filter((f) => f.size > 0);
        if (!files.length) return setError("Escolha ao menos uma imagem.");
        setBusy(true);
        setError(null);
        try {
          for (const file of files) {
            onUploaded(
              await uploadImage(file, {
                alt: String(data.get("alt") ?? ""),
                credit: String(data.get("credit") ?? ""),
                caption: String(data.get("caption") ?? ""),
                sourceUrl: String(data.get("sourceUrl") ?? ""),
              }),
            );
          }
          formRef.current?.reset();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Não foi possível enviar.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-1.5">
        <label htmlFor={`${uid}-upload-file`} className="text-sm font-bold">
          Imagens
        </label>
        <input
          id={`${uid}-upload-file`}
          name="file"
          type="file"
          accept="image/*"
          multiple
          className="text-sm"
        />
        <p className="text-meta text-muted-foreground">
          JPEG, PNG, WebP ou HEIC. O site gera os tamanhos e tira os dados de localização.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label htmlFor={`${uid}-upload-alt`} className="text-sm font-bold">
            Texto alternativo
          </label>
          <Input id={`${uid}-upload-alt`} name="alt" placeholder="O que a imagem mostra" />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={`${uid}-upload-credit`} className="text-sm font-bold">
            Crédito
          </label>
          <Input
            id={`${uid}-upload-credit`}
            name="credit"
            placeholder="Ex.: Foto: Volvo Cars / divulgação"
          />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={`${uid}-upload-caption`} className="text-sm font-bold">
            Legenda
          </label>
          <Input id={`${uid}-upload-caption`} name="caption" />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={`${uid}-upload-source`} className="text-sm font-bold">
            Link da fonte
          </label>
          <Input id={`${uid}-upload-source`} name="sourceUrl" type="url" placeholder="https://" />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-meta font-medium text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy} className="justify-self-start">
        <Upload aria-hidden />
        {busy ? "Enviando…" : "Enviar"}
      </Button>
    </form>
  );
}

/**
 * Picks one or several images from the library (or uploads new ones).
 * Uses the native <dialog>: focus trap and Esc come from the browser.
 */
export function MediaPicker({
  open,
  multiple = false,
  onClose,
  onSelect,
}: {
  open: boolean;
  multiple?: boolean;
  onClose: () => void;
  onSelect: (items: PickedMedia[]) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<PickedMedia[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const uid = useId();
  // The picker has its own forms: it is rendered at the end of <body>, never
  // inside the post form (nested forms are invalid HTML).
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const host = mounted ? document.body : null;

  const load = useCallback(async (term: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/admin/midia/lista?q=${encodeURIComponent(term)}`);
      const json = await res.json();
      setItems(json.items ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      setSelected([]);
      void load("");
    } else if (!open && dialog.open) dialog.close();
  }, [open, load, host]);

  const choose = (id: string) =>
    setSelected((cur) =>
      multiple ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : [id],
    );

  if (!host) return null;
  return createPortal(
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={`${uid}-title`}
      className="m-auto w-[min(56rem,calc(100vw-2rem))] border-2 border-foreground bg-background p-0 text-foreground backdrop:bg-ink/60"
    >
      <div className="grid max-h-[85svh] gap-4 overflow-y-auto p-4 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id={`${uid}-title`} className="text-title">
            {multiple ? "Escolher imagens" : "Escolher imagem"}
          </h2>
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
        </div>
        <details className="border border-border p-3">
          <summary className="cursor-pointer font-bold">Enviar novas imagens</summary>
          <div className="pt-3">
            <UploadForm
              compact
              onUploaded={(m) => {
                setItems((cur) => [m, ...cur]);
                choose(m.media.id);
              }}
            />
          </div>
        </details>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            void load(q);
          }}
          className="flex"
        >
          <label htmlFor={`${uid}-q`} className="sr-only">
            Buscar na biblioteca
          </label>
          <Input
            id={`${uid}-q`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por texto alternativo, legenda ou crédito"
            className="border-r-0"
          />
          <Button type="submit" variant="outline">
            Buscar
          </Button>
        </form>
        {loading ? (
          <p className="text-muted-foreground">Carregando…</p>
        ) : items.length === 0 ? (
          <p className="text-muted-foreground">Nenhuma imagem ainda. Envie a primeira acima.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {items.map(({ media, preview }) => {
              const on = selected.includes(media.id);
              return (
                <li key={media.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => choose(media.id)}
                    className={cn(
                      "relative block w-full border-2 text-left",
                      on ? "border-primary" : "border-transparent",
                    )}
                  >
                    {preview && (
                      <img
                        src={preview}
                        alt={media.alt || "Imagem sem texto alternativo"}
                        className="aspect-[4/3] w-full bg-granite object-cover"
                      />
                    )}
                    {on && (
                      <span className="absolute top-2 right-2 inline-flex size-7 items-center justify-center bg-primary text-primary-foreground">
                        <Check className="size-4" aria-hidden />
                      </span>
                    )}
                    <span className="block truncate px-1 py-1 text-[0.8125rem]">
                      {media.alt || "Sem texto alternativo"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!selected.length}
            onClick={() => {
              onSelect(selected.map((id) => items.find((i) => i.media.id === id)!).filter(Boolean));
              onClose();
            }}
          >
            {multiple && selected.length > 1
              ? `Inserir ${selected.length} imagens`
              : "Usar esta imagem"}
          </Button>
        </div>
      </div>
    </dialog>,
    host,
  );
}
