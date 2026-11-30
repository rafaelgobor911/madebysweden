/**
 * Legal texts live in code, next to their version (D-90): what a member
 * accepted is exactly the text of that version in git. All of them are drafts
 * for a lawyer's review (rule 8).
 */
import { LEGAL_VERSIONS } from "@/lib/members/rules";

import type { LegalText } from "./build";
import { cookies } from "./cookies";
import { privacidade } from "./privacidade";
import { regras } from "./regras";
import { termos } from "./termos";

export type { LegalText };

/** The cookie policy is informational (nobody accepts it): its own date. */
const COOKIES_VERSION = "2026-11-30";

export const LEGAL_TEXTS = { termos, privacidade, "regras-do-forum": regras, cookies } as const;

export type LegalSlug = keyof typeof LEGAL_TEXTS;

export const legalVersion = (slug: LegalSlug): string =>
  slug === "cookies" ? COOKIES_VERSION : LEGAL_VERSIONS[slug];
