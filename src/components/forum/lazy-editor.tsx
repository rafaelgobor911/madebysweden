"use client";

import dynamic from "next/dynamic";

/** Same size as the editor's frame (toolbar + text area): no layout shift when it arrives. */
function EditorPlaceholder() {
  return (
    <div className="border-2 border-foreground" aria-hidden>
      <div className="h-[3.25rem] border-b border-border" />
      <div className="min-h-44" />
    </div>
  );
}

/**
 * The forum editor (TipTap, ~130 KB) loads only when a form shows it, so pages
 * read by visitors (topics, areas) do not download it (Phase 8, D-109).
 */
export const ForumEditor = dynamic(() => import("./editor").then((m) => m.ForumEditor), {
  ssr: false,
  loading: EditorPlaceholder,
});
