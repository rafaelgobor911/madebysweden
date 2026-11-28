import type { Metadata } from "next";

import { StoryListPage } from "@/components/mbs/story-list";

export const metadata: Metadata = { title: "Guias" };

export default function Page() {
  return <StoryListPage type="guia" />;
}
