import type { Metadata } from "next";

import { Placeholder } from "@/components/placeholder";

export const metadata: Metadata = { title: "Sobre" };

export default function Page() {
  return <Placeholder title="Sobre">Esta página chega na Fase 2.</Placeholder>;
}
