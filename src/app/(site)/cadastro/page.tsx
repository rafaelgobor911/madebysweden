import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SignupForm } from "@/components/account/forms";
import { publicEnv } from "@/lib/env/public";
import { turnstileEnabled } from "@/lib/security/turnstile";
import { AccountShell } from "@/components/account/shell";
import { Callout } from "@/components/mbs/bits";
import { authBackend } from "@/lib/auth";
import { currentMember } from "@/lib/members/session";

import { signupAction } from "../conta/actions";

export const metadata: Metadata = { title: "Criar conta", robots: { index: false } };

export default function SignUpPage() {
  return (
    <AccountShell
      title="Criar conta"
      lead="Para participar do fórum, montar a sua garagem e anunciar peças. Grátis."
    >
      <Suspense fallback={<div className="min-h-96" />}>
        <SignUp />
      </Suspense>
    </AccountShell>
  );
}

async function SignUp() {
  if ((await currentMember())?.profile?.onboardedAt) redirect("/conta");
  if (!authBackend()) {
    return <Callout tone="info" title="As contas ainda não estão disponíveis neste ambiente." />;
  }
  return (
    <div className="grid gap-8">
      <SignupForm
        action={signupAction}
        turnstileSiteKey={turnstileEnabled() ? publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY : undefined}
      />
      <p className="border-t border-border pt-6">
        Já tem conta, aqui ou no Buy My Volvo?{" "}
        <Link href="/entrar" className="font-bold underline underline-offset-4">
          Entrar
        </Link>
      </p>
    </div>
  );
}
