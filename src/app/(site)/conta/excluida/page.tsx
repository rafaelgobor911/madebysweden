import type { Metadata } from "next";
import Link from "next/link";

import { AccountShell } from "@/components/account/shell";

export const metadata: Metadata = { title: "Conta excluída", robots: { index: false } };

export default function DeletedPage() {
  return (
    <AccountShell
      title="Conta excluída"
      lead="Os seus dados no Made by Sweden foram apagados. Obrigado por ter feito parte."
    >
      <p>
        <Link href="/" className="underline underline-offset-4">
          Voltar para a página inicial
        </Link>
      </p>
    </AccountShell>
  );
}
