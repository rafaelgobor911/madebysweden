import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AccountShell } from "@/components/account/shell";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/content/format";
import { requireMember } from "@/lib/members/session";

import { signOutAction } from "./actions";
import { db } from "@/lib/db/client";
import { activeSanction, sanctionMessage } from "@/lib/forum/standing";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false } };

const OK: Record<string, string> = {
  senha: "Senha trocada.",
  perfil: "Perfil salvo.",
  preferencias: "Preferências salvas.",
};

const LINKS = [
  {
    href: "/conta/notificacoes",
    label: "Notificações",
    hint: "Respostas, menções e soluções no fórum.",
  },
  {
    href: "/conta/anuncios",
    label: "Meus anúncios",
    hint: "Peças e acessórios que você anunciou.",
  },
  { href: "/conta/perfil", label: "Editar perfil", hint: "Nome, apelido, cidade, foto e bio." },
  { href: "/conta/garagem", label: "Minha garagem", hint: "Os Volvo que você tem ou já teve." },
  {
    href: "/conta/preferencias",
    label: "Preferências de e-mail",
    hint: "O que você quer receber.",
  },
  { href: "/conta/dados", label: "Meus dados", hint: "Baixar os seus dados ou excluir a conta." },
  {
    href: "/conta/nova-senha",
    label: "Trocar a senha",
    hint: "Ou criar uma, se você entra só por link.",
  },
];

export default function AccountPage(props: PageProps<"/conta">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Account {...props} />
    </Suspense>
  );
}

async function Account({ searchParams }: PageProps<"/conta">) {
  const { user, profile } = await requireMember("/conta");
  const sp = await searchParams;
  const ok = typeof sp.ok === "string" ? OK[sp.ok] : undefined;
  const sanction = await activeSanction(db(), profile.id);
  return (
    <AccountShell
      title="Minha conta"
      lead={`${profile.displayName} · @${profile.handle} · membro desde ${formatDate(profile.createdAt)}`}
    >
      {ok && <Callout tone="success" title={ok} />}
      {sanction && (
        <Callout
          tone="warning"
          title={sanction.kind === "ban" ? "Conta banida do fórum" : "Conta suspensa"}
        >
          {sanctionMessage(sanction)} Os seus dados continuam disponíveis em Meus dados.
        </Callout>
      )}
      <nav aria-label="Minha conta">
        <ul className="grid border-t border-border">
          <li className="border-b border-border">
            <Link
              href={`/u/${profile.handle}`}
              className="grid min-h-14 gap-0.5 py-3 hover:text-primary"
            >
              <span className="font-bold">Ver meu perfil público</span>
              <span className="text-meta text-muted-foreground">/u/{profile.handle}</span>
            </Link>
          </li>
          {LINKS.map((l) => (
            <li key={l.href} className="border-b border-border">
              <Link href={l.href} className="grid min-h-14 gap-0.5 py-3 hover:text-primary">
                <span className="font-bold">{l.label}</span>
                <span className="text-meta text-muted-foreground">{l.hint}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid gap-2">
        <p className="text-meta text-muted-foreground">Conectado como {user.email}.</p>
        <form action={signOutAction}>
          <Button type="submit" variant="outline">
            Sair
          </Button>
        </form>
      </div>
    </AccountShell>
  );
}
