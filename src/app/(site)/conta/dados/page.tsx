import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AccountShell } from "@/components/account/shell";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireMember } from "@/lib/members/session";

import { deleteAccountAction } from "../privacy-actions";

export const metadata: Metadata = { title: "Meus dados", robots: { index: false } };

const ERRORS: Record<string, string> = {
  confirmacao: "Para excluir, digite o seu apelido exatamente como aparece abaixo.",
  equipe:
    "Esta conta faz parte da equipe do site. Peça a um administrador para tirar o papel antes de excluir.",
};

export default function MyDataPage(props: PageProps<"/conta/dados">) {
  return (
    <AccountShell
      title="Meus dados"
      lead="O que o Made by Sweden guarda sobre você, e como apagar."
    >
      <Suspense fallback={<div className="min-h-64" />}>
        <MyData {...props} />
      </Suspense>
    </AccountShell>
  );
}

async function MyData({ searchParams }: PageProps<"/conta/dados">) {
  const { profile } = await requireMember("/conta/dados", { legal: false });
  const sp = await searchParams;
  const error = typeof sp.erro === "string" ? ERRORS[sp.erro] : undefined;
  return (
    <div className="grid gap-10">
      {error && <Callout tone="error" title={error} />}
      <section aria-labelledby="h-baixar" className="grid gap-3">
        <h2 id="h-baixar" className="text-heading">
          Baixar meus dados
        </h2>
        <p className="text-muted-foreground">
          Um arquivo com o seu perfil, a garagem, os endereços das suas fotos, os termos que você
          aceitou, as suas preferências e a lista de e-mails que o site enviou para você.
        </p>
        <a
          href="/conta/dados/exportar"
          download
          className="inline-flex h-11 items-center justify-self-start border-2 border-foreground px-4 font-bold hover:bg-granite"
        >
          Baixar meus dados (JSON)
        </a>
      </section>

      <section aria-labelledby="h-excluir" className="grid gap-4 border-t-2 border-foreground pt-6">
        <h2 id="h-excluir" className="text-heading">
          Excluir minha conta
        </h2>
        <div className="grid gap-2 text-muted-foreground">
          <p>
            Apaga tudo o que o Made by Sweden guarda sobre você: perfil, foto, garagem com as fotos,
            preferências e o registro dos termos aceitos. Não dá para desfazer.
          </p>
          <p>
            O seu login (e-mail e senha) é o mesmo do Buy My Volvo e continua valendo lá. Para
            apagar o login também, escreva para{" "}
            <Link href="/contato" className="underline underline-offset-4">
              a equipe
            </Link>
            .
          </p>
        </div>
        <form action={deleteAccountAction} className="grid gap-3">
          <div className="grid gap-1.5">
            <label htmlFor="confirm" className="text-sm font-bold">
              Para confirmar, digite o seu apelido: {profile.handle}
            </label>
            <Input id="confirm" name="confirm" autoComplete="off" autoCapitalize="none" required />
          </div>
          <Button type="submit" variant="destructive" className="justify-self-start">
            Excluir minha conta
          </Button>
        </form>
      </section>
      <p>
        <Link href="/conta" className="underline underline-offset-4">
          Voltar para minha conta
        </Link>
      </p>
    </div>
  );
}
