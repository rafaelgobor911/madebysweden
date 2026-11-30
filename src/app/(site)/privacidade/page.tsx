import type { Metadata } from "next";

import { LegalPage, legalMetadata } from "@/components/mbs/legal";

export const metadata: Metadata = legalMetadata("privacidade");

export default function Page() {
  return <LegalPage slug="privacidade" />;
}
