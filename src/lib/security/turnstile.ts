import "server-only";

/**
 * Cloudflare Turnstile (plan 4.6): the anti-robot check at sign-up and on a new
 * member's first post. Off when the keys are not set (development, tests); the
 * production build requires them (D-95).
 */
import { publicEnv } from "@/lib/env/public";
import { serverEnv } from "@/lib/env/server";

export const TURNSTILE_FIELD = "cf-turnstile-response";
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const turnstileEnabled = () =>
  Boolean(publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY && serverEnv().TURNSTILE_SECRET_KEY);

/** True when the check passed (or is off). Never throws: a failure counts as "not passed". */
export async function verifyTurnstile(
  token: unknown,
  ip: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const secret = serverEnv().TURNSTILE_SECRET_KEY;
  if (!secret || !publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set("remoteip", ip);
    const res = await fetchImpl(VERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
