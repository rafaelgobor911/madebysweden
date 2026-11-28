import type { Metadata } from "next";

import { Placeholder } from "@/components/placeholder";

export const metadata: Metadata = { title: "Fórum" };

export default function ForumPage() {
  return <Placeholder title="Fórum">O fórum da comunidade está em construção.</Placeholder>;
}
