"use client";

import Link from "next/link";
import { useActionState, useEffect, useId } from "react";

import type { ForumFormState } from "@/app/(site)/forum/actions";
import { Callout } from "@/components/mbs/callout";
import { Honeypot } from "@/components/security/honeypot";
import { Turnstile } from "@/components/security/turnstile";
import { Button, buttonVariants } from "@/components/ui/button";
import type { BodyDoc } from "@/lib/content/body";

import { clearDraft } from "./draft";
import { ForumEditor } from "./lazy-editor";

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
  reviewNote,
  turnstileSiteKey,
}: {
  action: Action;
  label: string;
  submitLabel: string;
  initial: BodyDoc;
  draftKey?: string;
  quote?: { id: string; author: string | null; excerpt: string; cancelHref: string } | null;
  cancelHref?: string;
  path: string;
  /** shown when the post will wait for the team (new member) */
  reviewNote?: string | null;
  /** anti-robot check on a member's first post */
  turnstileSiteKey?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const labelId = useId();

  // A reply was sent (the action refreshed the topic in place): point the address
  // to it and scroll there once it shows up.
  useEffect(() => {
    const anchor = state.sent;
    if (!anchor) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      const el = document.getElementById(anchor);
      if (el || ++tries > 40) {
        window.clearInterval(timer);
        if (!el) return;
        window.history.replaceState(null, "", `${window.location.pathname}#${anchor}`);
        el.scrollIntoView({ block: "start" });
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [state.sent]);
  return (
    <form
      action={formAction}
      onSubmit={() => clearDraft(draftKey)}
      className="relative grid gap-4"
      aria-labelledby={labelId}
    >
      <h2 id={labelId} className="text-title">
        {label}
      </h2>
      {quote && !state.sent && (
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
      <Honeypot />
      <ForumEditor
        key={state.sent ?? "editor"}
        initial={initial}
        labelId={labelId}
        draftKey={draftKey}
        invalid={Boolean(state.error)}
      />
      {reviewNote && <p className="text-meta text-muted-foreground">{reviewNote}</p>}
      <Turnstile siteKey={turnstileSiteKey} />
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
