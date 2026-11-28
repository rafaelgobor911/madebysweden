import type { Metadata } from "next";

import { Placeholder } from "@/components/placeholder";

export const metadata: Metadata = { title: "Contato" };

export default function Page() {
  return <Placeholder title="Contato">Esta página chega na Fase 2.</Placeholder>;
}
