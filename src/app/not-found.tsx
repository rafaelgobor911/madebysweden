import Link from "next/link";

import { Placeholder } from "@/components/placeholder";

export default function NotFound() {
  return (
    <Placeholder title="Página não encontrada">
      O endereço pode ter mudado ou ainda não existir.{" "}
      <Link href="/" className="text-primary underline-offset-4 hover:underline">
        Voltar para a página inicial
      </Link>
      .
    </Placeholder>
  );
}
