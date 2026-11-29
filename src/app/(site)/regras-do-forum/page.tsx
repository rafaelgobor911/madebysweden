import type { Metadata } from "next";

import { LegalPage, legalMetadata } from "@/components/mbs/legal";

export const metadata: Metadata = legalMetadata("regras-do-forum");

export default function Page() {
  return <LegalPage slug="regras-do-forum" />;
}
