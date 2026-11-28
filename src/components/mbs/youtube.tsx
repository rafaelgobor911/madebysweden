"use client";

import { Play } from "lucide-react";
import { useState } from "react";

/**
 * YouTube embed that loads nothing from Google until the reader asks
 * (performance on 4G and privacy: no third-party request before the click).
 */
export function YouTubeEmbed({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false);
  if (open) {
    return (
      <iframe
        className="aspect-video w-full"
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="group flex aspect-video w-full flex-col items-center justify-center gap-3 bg-ink text-on-ink"
    >
      <span className="inline-flex size-16 items-center justify-center bg-primary text-primary-foreground group-hover:opacity-90">
        <Play className="size-7" aria-hidden />
      </span>
      <span className="font-bold">Assistir ao vídeo</span>
      <span className="text-meta text-on-ink-muted">O YouTube só carrega depois do clique.</span>
    </button>
  );
}
