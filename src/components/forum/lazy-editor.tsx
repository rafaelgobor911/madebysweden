"use client";

import { type ComponentProps, lazy, Suspense } from "react";

import type { ForumEditor as Editor } from "./editor";

type Props = ComponentProps<typeof Editor>;

const LazyEditor = lazy(() => import("./editor").then((m) => ({ default: m.ForumEditor })));

/**
 * While the editor loads: the same frame (no layout shift) and the text in the
 * hidden field, so the form can be sent at any moment (an edit keeps its text).
 */
function EditorPlaceholder({ name = "body", initial }: Props) {
  return (
    <div className="border-2 border-foreground">
      <input type="hidden" name={name} value={JSON.stringify(initial)} />
      <div className="h-[3.25rem] border-b border-border" aria-hidden />
      <div className="min-h-44" aria-hidden />
    </div>
  );
}

/**
 * The forum editor (TipTap, ~130 KB) loads only when a form shows it, so pages
 * read by visitors (topics, areas) do not download it (Phase 8, D-109).
 */
export function ForumEditor(props: Props) {
  return (
    <Suspense fallback={<EditorPlaceholder {...props} />}>
      <LazyEditor {...props} />
    </Suspense>
  );
}
