import type { Metadata } from "next";

import { InstitutionalPage, institutionalMetadata } from "@/components/mbs/institutional";

export function generateMetadata(): Promise<Metadata> {
  return institutionalMetadata("regras-do-forum");
}

export default function Page() {
  return <InstitutionalPage slug="regras-do-forum" />;
}
