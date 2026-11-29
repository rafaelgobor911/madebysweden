import type { Metadata } from "next";
import Link from "next/link";

import { EmailLinkForm } from "@/components/account/forms";
import { AccountShell } from "@/components/account/shell";

import { forgotPasswordAction } from "../conta/actions";

export const metadata: Metadata = { title: "Esqueci a senha", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AccountShell title="Esqueci a senha" lead="Mandamos um link para você criar uma nova senha.">
      <EmailLinkForm action={forgotPasswordAction} button="Enviar link" />
      <p>
        <Link href="/entrar" className="underline underline-offset-4">
          Voltar para entrar
        </Link>
      </p>
    </AccountShell>
  );
}
