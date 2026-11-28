import Link from "next/link";

import { Placeholder } from "@/components/placeholder";

/** notFound() inside a site page: the (site) layout already brings header and footer. */
export default function SiteNotFound() {
  return (
    <Placeholder title="Página não encontrada">
      O endereço pode ter mudado ou ainda não existir.{" "}
      <Link href="/" className="text-primary underline underline-offset-4">
        Voltar para a página inicial
      </Link>
      .
    </Placeholder>
  );
}
