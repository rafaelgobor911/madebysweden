/**
 * Cookie consent (LGPD, plan 4.9 and rule 6), as on Buy My Volvo. The choice
 * lives in the visitor's browser (localStorage, an essential item); nothing
 * about it reaches our server. Pure helpers on top, browser store below.
 *
 * Basic Consent Mode: Google's tag is not even loaded before a choice that
 * allows it. Bump CONSENT_VERSION when the purposes change (everyone is asked
 * again).
 */
export const CONSENT_VERSION = "1:analytics";
export const CONSENT_STORAGE_KEY = "mbs-consent";
const CHANGE_EVENT = "mbs:consent-change";
const OPEN_EVENT = "mbs:consent-open";

/**
 * Inline script that runs before the first paint (site layout): a visitor who
 * already chose gets data-consent="set" on <html>, and the CSS hides the banner
 * the server sent. The banner is in the HTML from the start (no late paint, no
 * LCP penalty) and never flashes for returning visitors.
 */
export const CONSENT_PREPAINT = `try{var c=JSON.parse(localStorage.getItem(${JSON.stringify(
  CONSENT_STORAGE_KEY,
)})||"null");if(c&&c.v===${JSON.stringify(CONSENT_VERSION)}&&typeof c.analytics==="boolean")document.documentElement.setAttribute("data-consent","set")}catch(e){}`;

export interface ConsentChoice {
  /** Measurement (Google Analytics). */
  analytics: boolean;
}

interface StoredConsent extends ConsentChoice {
  v: string;
  /** When the choice was made (ISO). */
  at: string;
}

export function parseConsent(raw: string | null | undefined): ConsentChoice | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<StoredConsent>;
    if (data.v !== CONSENT_VERSION || typeof data.analytics !== "boolean") return null;
    return { analytics: data.analytics };
  } catch {
    return null;
  }
}

export const serializeConsent = (choice: ConsentChoice, now = new Date()) =>
  JSON.stringify({
    v: CONSENT_VERSION,
    analytics: choice.analytics,
    at: now.toISOString(),
  } satisfies StoredConsent);

type Signal = "granted" | "denied";

/** Consent Mode v2 signals: measurement as chosen, advertising always denied. */
export function consentSignals(choice: ConsentChoice | null): Record<string, Signal> {
  return {
    analytics_storage: choice?.analytics ? "granted" : "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  };
}

// --- Browser store -----------------------------------------------------------------

/** Fallback when storage is blocked: the choice holds until the page reloads. */
let inMemory: string | null = null;

/** Raw stored value (a string, so useSyncExternalStore gets a stable snapshot). */
export function readStoredConsent(): string | null {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY) ?? inMemory;
  } catch {
    return inMemory;
  }
}

export function saveConsent(choice: ConsentChoice) {
  inMemory = serializeConsent(choice);
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, inMemory);
  } catch {
    // Private mode or blocked storage: kept in memory only.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: choice }));
}

export function subscribeConsent(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONSENT_STORAGE_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Reopens the preferences (footer button). */
export const openConsentPreferences = () => window.dispatchEvent(new Event(OPEN_EVENT));

export function onConsentOpen(handler: () => void) {
  window.addEventListener(OPEN_EVENT, handler);
  return () => window.removeEventListener(OPEN_EVENT, handler);
}
