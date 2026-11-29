import type { Metadata } from "next";

import { LegalPage, legalMetadata } from "@/components/mbs/legal";

export const metadata: Metadata = legalMetadata("cookies");

export default function Page() {
  return <LegalPage slug="cookies" />;
}
