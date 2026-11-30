import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AccountShell } from "@/components/account/shell";
import { SubmitButton } from "@/components/forum/submit";
import { Callout, EmptyState } from "@/components/mbs/bits";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/content/format";
import { requireMember } from "@/lib/members/session";
import { myParts } from "@/lib/parts/queries";
import { db } from "@/lib/db/client";
import { formatPrice, STATUS_LABEL } from "@/lib/parts/rules";
import { partSettings } from "@/lib/parts/write";

import { partStatusAction } from "../../pecas/actions";

export const metadata: Metadata = { title: "Meus anúncios", robots: { index: false } };

export default function MyPartsPage(props: PageProps<"/conta/anuncios">) {
  return (
    <AccountShell title="Meus anúncios" lead="Peças e acessórios que você anunciou." wide>
      <Suspense fallback={<div className="min-h-64" />}>
        <MyParts {...props} />
      </Suspense>
    </AccountShell>
  );
}

async function MyParts({ searchParams }: PageProps<"/conta/anuncios">) {
  const { profile } = await requireMember("/conta/anuncios");
  const sp = await searchParams;
  const [parts, { days }] = await Promise.all([myParts(profile.id), partSettings(db())]);
  const op = (id: string, name: string, label: string, confirm?: string) => (
    <form action={partStatusAction} key={name}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={name} />
      <input type="hidden" name="back" value="/conta/anuncios" />
      <SubmitButton
        variant={name === "delete" ? "destructive" : "outline"}
        confirm={confirm}
        pendingLabel="Salvando…"
      >
        {label}
      </SubmitButton>
    </form>
  );
  return (
    <div className="grid gap-6">
      {sp.ok === "excluido" && <Callout tone="success" title="Anúncio excluído." />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-meta text-muted-foreground">
          Os anúncios ficam no ar por {days} dias. Uma semana antes de expirar, avisamos por e-mail.
        </p>
        <Link href="/pecas/anunciar" className={buttonVariants()}>
          Anunciar peça
        </Link>
      </div>
      {parts.length === 0 ? (
        <EmptyState title="Você ainda não anunciou nada">
          Peças e acessórios que você não usa mais podem ajudar outro dono.
        </EmptyState>
      ) : (
        <ul>
          {parts.map((p) => (
            <li key={p.id} className="grid gap-3 border-t border-border py-4">
              <div className="grid gap-1">
                <p className="text-meta text-muted-foreground">
                  <span className={p.status === "active" ? "font-bold text-primary" : "font-bold"}>
                    {STATUS_LABEL[p.status]}
                  </span>
                  {p.status === "active" && ` · no ar até ${formatDate(p.expiresAt)}`}
                  {` · ${p.viewsCount} ${p.viewsCount === 1 ? "visita" : "visitas"}`}
                </p>
                <Link href={p.path} className="text-heading hover:text-primary">
                  {p.title}
                </Link>
                <p className="text-meta">{formatPrice(p.priceCents)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {p.status !== "removed" && (
                  <Link
                    href={`${p.path}/editar`}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    Editar
                  </Link>
                )}
                {(p.status === "active" || p.status === "expired") && op(p.id, "renew", "Renovar")}
                {(p.status === "active" || p.status === "expired") &&
                  op(p.id, "sold", "Marcar como vendido")}
                {op(
                  p.id,
                  "delete",
                  "Excluir",
                  "Excluir o anúncio? Ele some para sempre, com as fotos.",
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
