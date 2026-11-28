import Link from "next/link";

import { Placeholder } from "@/components/placeholder";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="conteudo" className="flex flex-1 flex-col">
        <Placeholder title="Página não encontrada">
          O endereço pode ter mudado ou ainda não existir.{" "}
          <Link href="/" className="text-primary underline-offset-4 hover:underline">
            Voltar para a página inicial
          </Link>
          .
        </Placeholder>
      </main>
      <SiteFooter />
    </>
  );
}
