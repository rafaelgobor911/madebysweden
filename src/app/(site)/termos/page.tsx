import type { Metadata } from "next";

import { InstitutionalPage, institutionalMetadata } from "@/components/mbs/institutional";

export function generateMetadata(): Promise<Metadata> {
  return institutionalMetadata("termos");
}

export default function Page() {
  return <InstitutionalPage slug="termos" />;
}
