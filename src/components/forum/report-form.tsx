"use client";

import Link from "next/link";
import { useActionState } from "react";

import { type ForumFormState, reportAction } from "@/app/(site)/forum/actions";
import { Callout } from "@/components/mbs/callout";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

export function ReportForm({
  kind,
  id,
  back,
  label,
  excerpt,
  reasons,
}: {
  kind: string;
  id: string;
  back: string;
  label: string;
  excerpt: string;
  reasons: { value: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState<ForumFormState, FormData>(reportAction, {});
  return (
    <form action={formAction} className="grid gap-6">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="back" value={back} />
      <div className="grid gap-1 border-l-4 border-foreground bg-granite px-4 py-3">
        <p className="font-bold">{label}</p>
        {excerpt && <p className="text-meta text-muted-foreground">{excerpt}</p>}
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-bold">Motivo</legend>
        {reasons.map((r) => (
          <label key={r.value} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name="reason"
              value={r.value}
              required
              className="size-4 accent-[var(--primary)]"
            />
            {r.name}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-1.5">
        <label htmlFor="report-details" className="text-sm font-bold">
          Detalhes (opcional)
        </label>
        <Textarea id="report-details" name="details" maxLength={1000} />
      </div>
      {state.error && (
        <div aria-live="polite">
          <Callout tone="error" title={state.error} />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Enviando…" : "Enviar denúncia"}
        </Button>
        <Link href={back} className={buttonVariants({ variant: "outline", size: "lg" })}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
