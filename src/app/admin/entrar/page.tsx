import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Callout } from "@/components/mbs/bits";
import { Wordmark } from "@/components/site/wordmark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { currentStaff, deniedEmail, enabledTestLogin } from "@/lib/admin/auth";
import { supabaseConfigured } from "@/lib/admin/supabase";

import { requestLoginLink, signInForTest, signInWithGoogle, signOut } from "../auth-actions";

export const metadata: Metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  google: "Não foi possível entrar com o Google. Tente de novo.",
  indisponivel: "O login ainda não está configurado neste ambiente.",
  sessao: "Não foi possível entrar: o link expirou ou já foi usado. Peça outro.",
  email: "Confira o e-mail digitado.",
  limite: "Muitos pedidos de link. Aguarde alguns minutos e tente de novo.",
  falha: "Não foi possível enviar o link agora. Tente de novo em instantes.",
};

export default function LoginPage({ searchParams }: PageProps<"/admin/entrar">) {
  return (
    <main id="conteudo" className="mx-auto grid w-full max-w-md content-start gap-6 px-4 py-16">
      <Wordmark size="lg" />
      <Suspense fallback={<div className="min-h-80" />}>
        <LoginView searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginView({
  searchParams,
}: {
  searchParams: PageProps<"/admin/entrar">["searchParams"];
}) {
  if (await currentStaff()) redirect("/admin");
  const { erro, link } = await searchParams;
  const error = typeof erro === "string" ? ERRORS[erro] : undefined;
  const denied = await deniedEmail();
  const supabase = supabaseConfigured();
  const testEmail = enabledTestLogin();

  return (
    <>
      <div className="grid gap-2">
        <h1 className="text-headline">Entrar no painel</h1>
        <p className="text-muted-foreground">
          Acesso da equipe: administradores, editores e moderadores.
        </p>
      </div>

      {error && <Callout tone="error" title={error} />}
      {link === "enviado" && (
        <Callout tone="success" title="Se o e-mail tiver acesso, o link chegou">
          Abra o e-mail no mesmo aparelho ou em outro; o link vale por 1 hora.
        </Callout>
      )}

      {denied ? (
        <div className="grid gap-3 border-2 border-foreground p-4">
          <p>
            A conta <strong>{denied}</strong> não tem acesso ao painel. Peça a um administrador para
            dar um papel a ela.
          </p>
          <form action={signOut}>
            <Button type="submit" variant="outline">
              Sair e usar outra conta
            </Button>
          </form>
        </div>
      ) : (
        <>
          {supabase && (
            <>
              <form action={signInWithGoogle}>
                <Button type="submit" size="lg" className="w-full">
                  Entrar com Google
                </Button>
              </form>
              <form action={requestLoginLink} className="grid gap-2">
                <label htmlFor="email" className="text-sm font-bold">
                  Ou receba um link no e-mail
                </label>
                <div className="flex">
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    className="border-r-0"
                  />
                  <Button type="submit" variant="outline">
                    Enviar link
                  </Button>
                </div>
                <input
                  type="text"
                  name="site"
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden
                />
              </form>
            </>
          )}
          {testEmail && (
            <form action={signInForTest} className="grid gap-2 border-t border-border pt-6">
              <p className="text-meta text-muted-foreground">
                Ambiente de testes: entre como <strong>{testEmail}</strong>, sem senha. Não existe
                em produção.
              </p>
              <Button type="submit" variant="secondary">
                Entrar com o login de teste
              </Button>
            </form>
          )}
          {!supabase && !testEmail && (
            <Callout tone="warning" title="Nenhuma forma de login configurada neste ambiente." />
          )}
        </>
      )}
    </>
  );
}
