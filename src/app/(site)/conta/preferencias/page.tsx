import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AccountShell } from "@/components/account/shell";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { getPreferences } from "@/lib/members/privacy";
import { requireMember } from "@/lib/members/session";

import { savePreferencesAction } from "../privacy-actions";

export const metadata: Metadata = { title: "Preferências de e-mail", robots: { index: false } };

export default function PreferencesPage() {
  return (
    <AccountShell
      title="Preferências de e-mail"
      lead="E-mails da conta (confirmação, senha) sempre chegam. O resto é com você."
    >
      <Suspense fallback={<div className="min-h-64" />}>
        <Preferences />
      </Suspense>
    </AccountShell>
  );
}

async function Preferences() {
  const { profile } = await requireMember("/conta/preferencias");
  const prefs = await getPreferences(db(), profile.id);
  const options = [
    {
      name: "replies",
      label: "Respostas e menções no fórum",
      hint: "Quando alguém responder aos seus tópicos ou mencionar você.",
      checked: prefs.replies,
    },
    {
      name: "dailyDigest",
      label: "Resumo diário",
      hint: "Um e-mail por dia com o que aconteceu nos tópicos que você segue.",
      checked: prefs.dailyDigest,
    },
    {
      name: "newsletter",
      label: "Novidades do Made by Sweden",
      hint: "Matérias e avisos importantes, de vez em quando.",
      checked: prefs.newsletter,
    },
  ];
  return (
    <form action={savePreferencesAction} className="grid gap-6">
      <fieldset className="grid gap-4">
        <legend className="sr-only">O que você quer receber por e-mail</legend>
        {options.map((o) => (
          <label key={o.name} className="flex items-start gap-3">
            <input
              type="checkbox"
              name={o.name}
              defaultChecked={o.checked}
              className="mt-1 size-5 shrink-0 accent-primary"
            />
            <span className="grid gap-0.5">
              <span className="font-bold">{o.label}</span>
              <span className="text-meta text-muted-foreground">{o.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Button type="submit" size="lg" className="justify-self-start">
        Salvar preferências
      </Button>
      <p>
        <Link href="/conta" className="underline underline-offset-4">
          Voltar para minha conta
        </Link>
      </p>
    </form>
  );
}
