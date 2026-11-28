/**
 * Supabase Auth returns here (Google or the e-mail link): start the session and
 * go to the panel, which checks the role. Accepts `token_hash` (custom e-mail
 * template, works in any browser) and `code` (PKCE).
 */
import type { EmailOtpType } from "@supabase/supabase-js";
import { connection, type NextRequest } from "next/server";

import { supabaseConfigured, supabaseServer } from "@/lib/admin/supabase";

const OTP_TYPES = new Set<EmailOtpType>(["magiclink", "email", "signup", "invite"]);

const go = (path: string) =>
  new Response(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });

export async function GET(request: NextRequest) {
  // Always at request time (never prerendered), even where Supabase is not configured.
  await connection();
  if (!supabaseConfigured()) return go("/admin/entrar?erro=indisponivel");
  const params = request.nextUrl.searchParams;
  const supabase = await supabaseServer();
  try {
    const tokenHash = params.get("token_hash");
    const type = params.get("type") as EmailOtpType | null;
    if (tokenHash && type && OTP_TYPES.has(type)) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      return go(error ? "/admin/entrar?erro=sessao" : "/admin");
    }
    const code = params.get("code");
    if (!code) return go("/admin/entrar?erro=sessao");
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    return go(error ? "/admin/entrar?erro=sessao" : "/admin");
  } catch {
    return go("/admin/entrar?erro=sessao");
  }
}
