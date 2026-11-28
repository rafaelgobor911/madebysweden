"use client";

import { Check, Link2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

/** Share buttons, WhatsApp first (plan 4.1). "Copiar link" needs JavaScript; the rest are plain links. */
export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const text = encodeURIComponent(`${title} ${url}`);
  const link =
    "inline-flex h-11 items-center gap-2 border-2 border-foreground px-4 text-[0.9375rem] font-bold hover:bg-granite";
  return (
    <div className="grid gap-2">
      <p className="text-label font-bold text-muted-foreground uppercase">Compartilhar</p>
      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${text}`}
          className={`${link} border-primary bg-primary text-primary-foreground hover:bg-primary`}
        >
          WhatsApp
        </a>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
          className={link}
        >
          Facebook
        </a>
        <a href={`https://x.com/intent/post?text=${text}`} className={link}>
          X
        </a>
        <Button
          variant="outline"
          onClick={() => {
            navigator.clipboard?.writeText(url).then(
              () => setCopied(true),
              () => setCopied(false),
            );
          }}
        >
          {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}
          {copied ? "Link copiado" : "Copiar link"}
        </Button>
      </div>
    </div>
  );
}
