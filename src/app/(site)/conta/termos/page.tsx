import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AccountShell } from "@/components/account/shell";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { pendingLegal } from "@/lib/members/privacy";
import { safeNext } from "@/lib/members/rules";
import { requireMember } from "@/lib/members/session";

import { acceptLegalAction } from "../privacy-actions";

export const metadata: Metadata = { title: "Termos atualizados", robots: { index: false } };

const NAMES: Record<string, { label: string; href: string }> = {
  termos: { label: "Termos de uso", href: "/termos" },
  privacidade: { label: "Política de privacidade", href: "/privacidade" },
  "regras-do-forum": { label: "Regras do fórum", href: "/regras-do-forum" },
};

export default function LegalPage(props: PageProps<"/conta/termos">) {
  return (
    <AccountShell title="Atualizamos os nossos termos">
      <Suspense fallback={<div className="min-h-64" />}>
        <Legal {...props} />
      </Suspense>
    </AccountShell>
  );
}

async function Legal({ searchParams }: PageProps<"/conta/termos">) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const { profile } = await requireMember("/conta/termos", { legal: false });
  const pending = await pendingLegal(db(), profile.id);
  if (!pending.length) redirect(next);
  return (
    <form action={acceptLegalAction} className="grid gap-5">
      {sp.erro === "aceite" && <Callout tone="error" title="Marque a caixa para continuar." />}
      <input type="hidden" name="next" value={next} />
      <p>Para continuar usando a sua conta, leia e aceite a nova versão de:</p>
      <ul className="list-disc pl-5">
        {pending.map((doc) => (
          <li key={doc}>
            <Link
              href={NAMES[doc]!.href}
              target="_blank"
              className="font-bold underline underline-offset-4"
            >
              {NAMES[doc]!.label}
            </Link>
          </li>
        ))}
      </ul>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="accept" required className="size-5 accent-primary" />
        Li e aceito
      </label>
      <Button type="submit" size="lg" className="justify-self-start">
        Continuar
      </Button>
    </form>
  );
}
