"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

interface TurnstileApi {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/**
 * Cloudflare Turnstile widget (explicit render, so it also works after client
 * navigation). It adds a hidden "cf-turnstile-response" field to the form it
 * sits in. Renders nothing without the site key.
 */
export function Turnstile({ siteKey }: { siteKey: string | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!siteKey || !ref.current) return;
    if (!ready && !window.turnstile) return;
    const id = window.turnstile!.render(ref.current, {
      sitekey: siteKey,
      language: "pt-br",
      theme: "auto",
    });
    return () => window.turnstile?.remove(id);
  }, [siteKey, ready]);

  if (!siteKey) return null;
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <div ref={ref} className="min-h-[65px]" />
    </>
  );
}
