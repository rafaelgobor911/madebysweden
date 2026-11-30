"use client";

import Link from "next/link";
import { useEffect, useId, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  type ConsentChoice,
  onConsentOpen,
  openConsentPreferences,
  parseConsent,
  readStoredConsent,
  saveConsent,
  subscribeConsent,
} from "@/lib/analytics/consent";
import { applyConsent, isUntrackedPath } from "@/lib/analytics/gtag";

const serverSnapshot = () => undefined;

/**
 * Consent banner + Google Analytics (plan 4.9, rule 6, D-108). Mounted only when
 * NEXT_PUBLIC_GA_MEASUREMENT_ID is set; nothing is loaded or sent before the
 * visitor allows it. The choice can be changed in the footer at any time.
 */
export function Analytics({ gaId }: { gaId: string }) {
  const raw = useSyncExternalStore(subscribeConsent, readStoredConsent, serverSnapshot);
  // undefined: server render and hydration (the pre-paint script decides what
  // shows); null: no valid choice yet.
  const choice = raw === undefined ? undefined : parseConsent(raw);
  const [open, setOpen] = useState(false);
  // Read once on the client (usePathname would make every page dynamic).
  const [untracked] = useState(
    () => typeof window !== "undefined" && isUntrackedPath(window.location.pathname),
  );

  useEffect(() => onConsentOpen(() => setOpen(true)), []);

  useEffect(() => {
    if (choice && !untracked) applyConsent(choice, gaId);
    // raw is the stable identity of the choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw, untracked]);

  const save = (next: ConsentChoice) => {
    saveConsent(next);
    setOpen(false);
  };
  // Server render and hydration show the initial banner; the pre-paint script
  // (CONSENT_PREPAINT, in the site layout) hides it for visitors who already chose.
  if (open) {
    return (
      <ConsentBanner
        mode="open"
        current={choice ?? null}
        onSave={save}
        onClose={() => setOpen(false)}
      />
    );
  }
  return choice ? null : <ConsentBanner mode="initial" current={null} onSave={save} />;
}

function ConsentBanner({
  mode,
  current,
  onSave,
  onClose,
}: {
  /** initial: hidden before paint for visitors who already chose; open: reopened from the footer */
  mode: "initial" | "open";
  current: ConsentChoice | null;
  onSave: (choice: ConsentChoice) => void;
  onClose?: () => void;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={`${id}-t`}
      className="fixed inset-x-0 bottom-0 z-50 border-t-2 border-foreground bg-background"
      data-consent-banner={mode}
    >
      <div className="mx-auto grid w-full max-w-[76rem] gap-4 px-4 py-5 sm:px-8 md:grid-cols-[1fr_auto] md:items-end">
        <div className="grid gap-1.5">
          <h2 id={`${id}-t`} className="font-bold">
            Cookies e estatísticas
          </h2>
          <p className="max-w-[44rem] text-meta text-muted-foreground">
            Usamos só os cookies necessários para o site funcionar. Com a sua permissão, usamos
            também o Google Analytics para contar visitas e saber quais páginas são mais lidas, sem
            publicidade.{" "}
            {current
              ? `Hoje: estatísticas ${current.analytics ? "permitidas" : "recusadas"}. `
              : "Você pode mudar a escolha quando quiser, no rodapé. "}
            <Link
              href="/cookies"
              className="font-bold text-foreground underline underline-offset-4"
            >
              Política de cookies
            </Link>
          </p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          {onClose && (
            <Button variant="ghost" size="lg" onClick={onClose}>
              Fechar
            </Button>
          )}
          <Button variant="outline" size="lg" onClick={() => onSave({ analytics: false })}>
            Recusar
          </Button>
          <Button size="lg" onClick={() => onSave({ analytics: true })}>
            Permitir estatísticas
          </Button>
        </div>
      </div>
    </section>
  );
}

/** Footer button that reopens the cookie choice. */
export function CookiePreferencesButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={openConsentPreferences} className={className}>
      Preferências de cookies
    </button>
  );
}
