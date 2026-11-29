import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { authBackend } from "@/lib/auth";
import type { AuthUser, LinkType } from "@/lib/auth/backend";
import { db } from "@/lib/db/client";
import { findMemberProfile } from "@/lib/members/profiles";
import { safeNext } from "@/lib/members/rules";

const LINK_TYPES = new Set<LinkType>(["signup", "magiclink", "recovery"]);

/**
 * Lands the links of the account e-mails (`?token_hash=…&type=…`) and the
 * Google sign-in (`?code=…`): starts the session and sends the member on.
 */
export async function GET(request: NextRequest) {
  const backend = authBackend();
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as LinkType | null;
  const code = params.get("code");

  let user: AuthUser | null = null;
  if (backend && tokenHash && type && LINK_TYPES.has(type))
    user = await backend.verify(tokenHash, type);
  else if (backend && code) user = await backend.exchangeCode(code);
  if (!user) redirect("/entrar?erro=link");

  if (type === "recovery") redirect("/conta/nova-senha");
  const profile = await findMemberProfile(db(), user);
  if (!profile?.onboardedAt) redirect(`/conta/bem-vindo?next=${encodeURIComponent(next)}`);
  redirect(next);
}
