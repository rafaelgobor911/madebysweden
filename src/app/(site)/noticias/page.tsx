import type { Metadata } from "next";

import { StoryListPage } from "@/components/mbs/story-list";

export const metadata: Metadata = { title: "Notícias" };

export default function Page() {
  return <StoryListPage type="noticia" />;
}
