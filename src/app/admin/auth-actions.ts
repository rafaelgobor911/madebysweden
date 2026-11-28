"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createTestSession, TEST_SESSION_COOKIE, TEST_SESSION_HOURS } from "@/lib/admin/access";
import { enabledTestLogin } from "@/lib/admin/auth";
import { supabaseConfigured, supabaseServer } from "@/lib/admin/supabase";
import { serverEnv } from "@/lib/env/server";
import { site } from "@/lib/site";

/** "Entrar com Google" (Supabase Auth OAuth with PKCE). */
export async function signInWithGoogle() {
  if (!supabaseConfigured()) redirect("/admin/entrar?erro=indisponivel");
  const { data, error } = await (
    await supabaseServer()
  ).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${site.url}/admin/auth/callback` },
  });
  if (error || !data.url) redirect("/admin/entrar?erro=google");
  redirect(data.url);
}

/**
 * "Receber link por e-mail". The answer is the same for any e-mail (no hint about
 * who is staff); access is decided after the login, by role.
 */
export async function requestLoginLink(form: FormData) {
  if (form.get("site")) redirect("/admin/entrar?link=enviado"); // honeypot
  if (!supabaseConfigured()) redirect("/admin/entrar?erro=indisponivel");
  const parsed = z
    .email()
    .max(254)
    .safeParse(
      String(form.get("email") ?? "")
        .trim()
        .toLowerCase(),
    );
  if (!parsed.success) redirect("/admin/entrar?erro=email");
  const { error } = await (
    await supabaseServer()
  ).auth.signInWithOtp({
    email: parsed.data,
    options: {
      emailRedirectTo: `${site.url}/admin/auth/callback?next=%2Fadmin`,
      shouldCreateUser: true,
    },
  });
  if (error) redirect(`/admin/entrar?erro=${error.status === 429 ? "limite" : "falha"}`);
  redirect("/admin/entrar?link=enviado");
}

/** Test login (e2e and staging review only; see enabledTestLogin). */
export async function signInForTest() {
  const email = enabledTestLogin();
  const key = serverEnv().HASH_SALT;
  if (!email || !key) redirect("/admin/entrar");
  (await cookies()).set(TEST_SESSION_COOKIE, createTestSession(key, email), {
    httpOnly: true,
    sameSite: "lax",
    secure: site.url.startsWith("https://"),
    path: "/",
    maxAge: TEST_SESSION_HOURS * 3600,
  });
  redirect("/admin");
}

export async function signOut() {
  (await cookies()).delete({ name: TEST_SESSION_COOKIE, path: "/" });
  if (supabaseConfigured()) await (await supabaseServer()).auth.signOut();
  redirect("/admin/entrar");
}
