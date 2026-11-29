"use server";

import { randomBytes } from "node:crypto";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  createTestSession,
  isAdminEmail,
  TEST_SESSION_COOKIE,
  TEST_SESSION_HOURS,
} from "@/lib/admin/access";
import { enabledTestLogin } from "@/lib/admin/auth";
import { supabaseConfigured, supabaseServer } from "@/lib/admin/supabase";
import { accountMail, authBackend } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { sendEmail } from "@/lib/email/send";
import { adminLoginEmail } from "@/lib/email/templates";
import { serverEnv } from "@/lib/env/server";
import { hashKey, overLimit } from "@/lib/members/rate-limit";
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
 * "Receber link por e-mail". The MBS writes and sends the e-mail itself (the
 * shared Supabase project's templates belong to Buy My Volvo, D-72), and only
 * to staff; the answer is the same for any address (no hint about who is staff).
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
  const email = parsed.data;
  const env = serverEnv();
  const salt = env.HASH_SALT ?? "no-salt";
  if (await overLimit(db(), `admin-link:${hashKey(salt, email)}`, 5, 3600)) {
    redirect("/admin/entrar?erro=limite");
  }
  const [staff] = await db()`select 1 from mbs.profiles where email = ${email} and role <> 'user'`;
  if (!staff && !isAdminEmail(email, env.ADMIN_EMAILS)) redirect("/admin/entrar?link=enviado");

  const backend = authBackend();
  if (!backend) redirect("/admin/entrar?erro=indisponivel");
  let token = await backend.linkToken(email, "magiclink");
  let type = "magiclink";
  if (!token) {
    // First login of someone in ADMIN_EMAILS: a login without a password (the link sets it up).
    const created = await backend.createLogin(email, randomBytes(24).toString("base64url"));
    if (created.ok) [token, type] = [created.tokenHash, "signup"];
  }
  if (!token) redirect("/admin/entrar?erro=falha");
  const link = `${site.url}/admin/auth/callback?token_hash=${encodeURIComponent(token)}&type=${type}`;
  const sent = await sendEmail(db(), adminLoginEmail(email, link), accountMail());
  redirect(sent ? "/admin/entrar?link=enviado" : "/admin/entrar?erro=falha");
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
