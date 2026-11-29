import "server-only";

/**
 * Supabase Auth backend. Link tokens come from the admin API (generateLink),
 * which creates the token without sending any e-mail; the MBS e-mails its own
 * link to /conta/confirmar, where verifyOtp starts the session (D-72). No
 * redirect URL of the shared project is involved, except for Google.
 */
import { createClient } from "@supabase/supabase-js";

import { supabaseServer } from "@/lib/admin/supabase";
import { publicEnv } from "@/lib/env/public";
import type { ServerEnv } from "@/lib/env/schema";
import { site } from "@/lib/site";

import type { AuthBackend } from "./backend";

export function supabaseAuthBackend(env: ServerEnv): AuthBackend {
  const admin = () => {
    if (!env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
    return createClient(publicEnv.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth.admin;
  };

  return {
    kind: "supabase",

    async currentUser() {
      try {
        const { data } = await (await supabaseServer()).auth.getUser();
        return data.user?.email ? { id: data.user.id, email: data.user.email.toLowerCase() } : null;
      } catch {
        return null;
      }
    },

    async createLogin(email, password) {
      const { data, error } = await admin().generateLink({ type: "signup", email, password });
      if (error || !data.user) {
        const code = (error as { code?: string } | null)?.code ?? "";
        if (code === "weak_password") return { ok: false, reason: "weak" };
        if (code === "email_exists" || code === "user_already_exists" || error?.status === 422) {
          return { ok: false, reason: "exists" };
        }
        return { ok: false, reason: "failed" };
      }
      return { ok: true, userId: data.user.id, tokenHash: data.properties.hashed_token };
    },

    async linkToken(email, type) {
      const { data, error } = await admin().generateLink({ type, email });
      if (error) return null;
      return data.properties.hashed_token;
    },

    async verify(tokenHash, type) {
      const supabase = await supabaseServer();
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: type === "signup" ? "email" : type,
      });
      if (error || !data.user?.email) return null;
      return { id: data.user.id, email: data.user.email.toLowerCase() };
    },

    async signInWithPassword(email, password) {
      const { error } = await (await supabaseServer()).auth.signInWithPassword({ email, password });
      if (!error) return { ok: true };
      if (error.code === "email_not_confirmed") return { ok: false, reason: "unconfirmed" };
      if (error.code === "invalid_credentials" || error.status === 400) {
        return { ok: false, reason: "invalid" };
      }
      return { ok: false, reason: "failed" };
    },

    async updatePassword(password) {
      const { error } = await (await supabaseServer()).auth.updateUser({ password });
      return !error;
    },

    async signOut() {
      await (await supabaseServer()).auth.signOut();
    },

    async exchangeCode(code) {
      const { data, error } = await (await supabaseServer()).auth.exchangeCodeForSession(code);
      if (error || !data.user?.email) return null;
      return { id: data.user.id, email: data.user.email.toLowerCase() };
    },

    async googleUrl(next) {
      if (!env.AUTH_GOOGLE_ENABLED) return null;
      const { data, error } = await (
        await supabaseServer()
      ).auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${site.url}/conta/confirmar?next=${encodeURIComponent(next)}` },
      });
      return error ? null : data.url;
    },
  };
}
