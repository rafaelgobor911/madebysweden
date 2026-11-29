import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { EmailLinkForm, LoginForm } from "@/components/account/forms";
import { AccountShell } from "@/components/account/shell";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { authBackend } from "@/lib/auth";
import { serverEnv } from "@/lib/env/server";
import { safeNext } from "@/lib/members/rules";
import { currentMember } from "@/lib/members/session";

import { googleAction, loginAction, magicLinkAction } from "../conta/actions";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

const ERRORS: Record<string, string> = {
  link: "Esse link expirou ou já foi usado. Peça um novo abaixo.",
  sessao: "Entre de novo para continuar.",
  google: "Não foi possível entrar com o Google agora. Use o e-mail.",
};

export default function SignInPage(props: PageProps<"/entrar">) {
  return (
    <AccountShell title="Entrar" lead="A mesma conta vale no Made by Sweden e no Buy My Volvo.">
      <Suspense fallback={<div className="min-h-96" />}>
        <SignIn {...props} />
      </Suspense>
    </AccountShell>
  );
}

async function SignIn({ searchParams }: PageProps<"/entrar">) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const member = await currentMember();
  if (member?.profile?.onboardedAt) redirect(next);
  const backend = authBackend();
  if (!backend) {
    return <Callout tone="info" title="As contas ainda não estão disponíveis neste ambiente." />;
  }
  const error = typeof sp.erro === "string" ? ERRORS[sp.erro] : undefined;
  const google = serverEnv().AUTH_GOOGLE_ENABLED && backend.kind === "supabase";
  return (
    <div className="grid gap-10">
      {error && <Callout tone="error" title={error} />}
      <LoginForm action={loginAction} next={next} />
      {google && (
        <form action={googleAction}>
          <input type="hidden" name="next" value={next} />
          <Button type="submit" variant="outline" size="lg">
            Entrar com Google
          </Button>
        </form>
      )}
      <section aria-labelledby="h-link" className="grid gap-3 border-t border-border pt-6">
        <h2 id="h-link" className="text-heading">
          Entrar sem senha
        </h2>
        <p className="text-muted-foreground">
          Mandamos um link de acesso para o seu e-mail. Serve também para confirmar uma conta nova.
        </p>
        <EmailLinkForm action={magicLinkAction} next={next} button="Receber link de acesso" />
      </section>
      <p className="border-t border-border pt-6">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-bold underline underline-offset-4">
          Criar conta
        </Link>
      </p>
    </div>
  );
}
