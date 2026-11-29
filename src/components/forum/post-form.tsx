"use client";

import Link from "next/link";
import { useActionState, useId } from "react";

import type { ForumFormState } from "@/app/(site)/forum/actions";
import { Callout } from "@/components/mbs/bits";
import { Button, buttonVariants } from "@/components/ui/button";
import type { BodyDoc } from "@/lib/content/body";

import { clearDraft, ForumEditor } from "./editor";

type Action = (prev: ForumFormState, form: FormData) => Promise<ForumFormState>;

/**
 * Reply to a topic, or edit a reply. The text stays in this browser while it is
 * written (automatic draft) and is cleared once sent.
 */
export function PostForm({
  action,
  label,
  submitLabel,
  initial,
  draftKey,
  quote,
  cancelHref,
  path,
}: {
  action: Action;
  label: string;
  submitLabel: string;
  initial: BodyDoc;
  draftKey?: string;
  quote?: { id: string; author: string | null; excerpt: string; cancelHref: string } | null;
  cancelHref?: string;
  path: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const labelId = useId();
  return (
    <form
      action={formAction}
      onSubmit={() => clearDraft(draftKey)}
      className="grid gap-4"
      aria-labelledby={labelId}
    >
      <h2 id={labelId} className="text-title">
        {label}
      </h2>
      {quote && (
        <div className="grid gap-1 border-l-4 border-foreground bg-granite px-4 py-3">
          <p className="text-meta font-bold">
            Citando {quote.author ?? "usuário removido"}{" "}
            <Link
              href={quote.cancelHref}
              scroll={false}
              className="font-normal underline underline-offset-4"
            >
              remover citação
            </Link>
          </p>
          <p className="text-meta text-muted-foreground">{quote.excerpt}</p>
          <input type="hidden" name="quote" value={quote.id} />
        </div>
      )}
      <input type="hidden" name="path" value={path} />
      <ForumEditor
        initial={initial}
        labelId={labelId}
        draftKey={draftKey}
        invalid={Boolean(state.error)}
      />
      {state.error && (
        <div aria-live="polite">
          <Callout tone="error" title={state.error} />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Enviando…" : submitLabel}
        </Button>
        {cancelHref && (
          <Link href={cancelHref} className={buttonVariants({ variant: "outline", size: "lg" })}>
            Cancelar
          </Link>
        )}
      </div>
    </form>
  );
}
