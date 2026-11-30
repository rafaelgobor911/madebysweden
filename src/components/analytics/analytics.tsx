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
 * Consent banner + Google Analytics (plan 4.9, rule 6). Mounted only when
 * NEXT_PUBLIC_GA_MEASUREMENT_ID is set; nothing is loaded or sent before the
 * visitor allows it. The choice can be changed in the footer at any time.
 */
export function Analytics({ gaId }: { gaId: string }) {
  const raw = useSyncExternalStore(subscribeConsent, readStoredConsent, serverSnapshot);
  // undefined: not hydrated yet (render nothing); null: no valid choice yet.
  const choice = raw === undefined ? undefined : parseConsent(raw);
  const [open, setOpen] = useState(false);
  // Read once on the client (usePathname would make every page dynamic). The
  // confirmation link is opened straight from the e-mail, so the first page is enough.
  const [untracked] = useState(
    () => typeof window !== "undefined" && isUntrackedPath(window.location.pathname),
  );

  useEffect(() => onConsentOpen(() => setOpen(true)), []);

  useEffect(() => {
    if (choice && !untracked) applyConsent(choice, gaId);
    // raw is the stable identity of the choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw, untracked]);

  if (untracked || choice === undefined || (choice && !open)) return null;
  return (
    <ConsentBanner
      current={choice}
      onSave={(next) => {
        saveConsent(next);
        setOpen(false);
      }}
      onClose={choice ? () => setOpen(false) : undefined}
    />
  );
}

function ConsentBanner({
  current,
  onSave,
  onClose,
}: {
  current: ConsentChoice | null;
  onSave: (choice: ConsentChoice) => void;
  onClose?: () => void;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={`${id}-t`}
      className="fixed inset-x-0 bottom-0 z-50 border-t-2 border-foreground bg-background"
      data-consent-banner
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
