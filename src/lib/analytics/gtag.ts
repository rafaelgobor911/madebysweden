/**
 * Google tag (gtag.js) for GA4, loaded only after consent (as on Buy My Volvo).
 * Browser-only; nothing happens until the visitor allows measurement.
 */
import { type ConsentChoice, consentSignals } from "./consent";

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

let configured = false;

/**
 * Pages the tag never loads on: the team's panel and the e-mail confirmation
 * link (its address carries a token).
 */
export const isUntrackedPath = (pathname: string | null) =>
  !!pathname && (pathname.startsWith("/admin") || pathname.startsWith("/conta/confirmar"));

/** Sets up the tag for this choice: loads gtag.js the first time measurement is allowed. */
export function applyConsent(choice: ConsentChoice, gaId: string) {
  if (!window.gtag) {
    if (!choice.analytics) return;
    window.dataLayer = window.dataLayer ?? [];
    // gtag.js reads `arguments` objects from the dataLayer.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    window.gtag("consent", "default", consentSignals(null));
    window.gtag("js", new Date());
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
    document.head.appendChild(script);
  }
  window.gtag("consent", "update", consentSignals(choice));
  if (choice.analytics && !configured) {
    configured = true;
    window.gtag("config", gaId);
  }
  if (!choice.analytics) clearGoogleCookies();
}

/** Removes the Analytics cookies when the visitor turns measurement off. */
function clearGoogleCookies() {
  const host = window.location.hostname;
  const domains = ["", host, `.${host.split(".").slice(-3).join(".")}`];
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0]!.trim();
    if (!name.startsWith("_ga")) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ""}`;
    }
  }
}
