"use server";

import { redirect } from "next/navigation";

import { accountMail, authBackend } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { sendEmail } from "@/lib/email/send";
import { confirmSignupEmail, magicLinkEmail, recoveryEmail } from "@/lib/email/templates";
import { serverEnv } from "@/lib/env/server";
import { HandleTakenError, handleTaken, onboardMember } from "@/lib/members/profiles";
import { hashKey, overLimit } from "@/lib/members/rate-limit";
import {
  emailSchema,
  fieldErrors,
  onboardingSchema,
  passwordSchema,
  safeNext,
  signupSchema,
} from "@/lib/members/rules";
import { clientIp, currentMember } from "@/lib/members/session";
import { site } from "@/lib/site";
import { isBlockedEmail } from "@/lib/forum/spam";
import { HONEYPOT_FIELD } from "@/lib/forum/rules";
import { TURNSTILE_FIELD, verifyTurnstile } from "@/lib/security/turnstile";

export interface AccountFormState {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  values?: Record<string, string>;
  /** Demo mode without e-mail: the link is shown on screen (staging review, tests). */
  demoLink?: string;
}

const UNAVAILABLE: AccountFormState = {
  message: "As contas ainda não estão disponíveis neste ambiente.",
};
const TOO_MANY: AccountFormState = {
  message: "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.",
};

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

/** Link to /conta/confirmar for a one-time token. */
const confirmLink = (tokenHash: string, type: string, next: string) =>
  `${site.url}/conta/confirmar?token_hash=${encodeURIComponent(tokenHash)}&type=${type}&next=${encodeURIComponent(next)}`;

/** Sends an account e-mail; in demo mode without SMTP, also returns the link for the screen. */
async function deliver(message: Parameters<typeof sendEmail>[1], link: string) {
  const mail = accountMail();
  const sent = await sendEmail(db(), message, mail);
  return { sent, demoLink: !mail.mailer && mail.keepBody ? link : undefined };
}

const ipKey = async () => {
  const ip = await clientIp();
  return ip ? `ip:${ip}` : null;
};

/** Rate limit by IP (when the hosting reports one) and by e-mail. */
async function limited(
  kind: string,
  values: (string | null)[],
  limit: number,
  windowSeconds: number,
) {
  const salt = serverEnv().HASH_SALT ?? "no-salt";
  for (const value of values) {
    if (!value) continue;
    if (await overLimit(db(), `${kind}:${hashKey(salt, value)}`, limit, windowSeconds)) return true;
  }
  return false;
}

export async function signupAction(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const backend = authBackend();
  if (!backend) return UNAVAILABLE;
  const values = {
    name: text(form, "name"),
    handle: text(form, "handle"),
    email: text(form, "email"),
    accept: form.get("accept") === "on" ? "on" : "",
  };
  const parsed = signupSchema.safeParse({
    ...values,
    password: text(form, "password"),
    accept: form.get("accept") === "on",
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  const data = parsed.data;

  // A robot that filled the hidden field gets the usual answer and nothing else (plan 4.6).
  if (text(form, HONEYPOT_FIELD)) {
    return {
      ok: true,
      message: `Conta criada. Enviamos um link de confirmação para ${data.email}: abra o e-mail para ativar a conta.`,
    };
  }
  if (await limited("signup", [await ipKey(), `email:${data.email}`], 5, 3600)) {
    return { ...TOO_MANY, values };
  }
  if (!(await verifyTurnstile(form.get(TURNSTILE_FIELD), await clientIp()))) {
    return { message: "Confirme a verificação contra robôs e tente de novo.", values };
  }
  if (await isBlockedEmail(db(), data.email)) {
    return {
      errors: {
        email: "Use um e-mail pessoal ou de trabalho: endereços temporários não são aceitos.",
      },
      values,
    };
  }
  if (await handleTaken(db(), data.handle)) {
    return { errors: { handle: "Esse apelido já está em uso. Escolha outro." }, values };
  }

  const created = await backend.createLogin(data.email, data.password);
  if (!created.ok) {
    if (created.reason === "exists") {
      return {
        errors: {
          email:
            "Já existe uma conta com esse e-mail (talvez criada no Buy My Volvo). Entre com a sua senha ou peça um link de acesso.",
        },
        values,
      };
    }
    if (created.reason === "weak") {
      return { errors: { password: "Escolha uma senha mais forte." }, values };
    }
    return { message: "Não foi possível criar a conta agora. Tente de novo em instantes.", values };
  }

  try {
    await onboardMember(db(), { id: created.userId, email: data.email }, data);
  } catch (e) {
    if (e instanceof HandleTakenError) {
      return { errors: { handle: "Esse apelido acabou de ser escolhido. Escolha outro." }, values };
    }
    throw e;
  }

  const link = confirmLink(created.tokenHash, "signup", "/conta");
  const { sent, demoLink } = await deliver(confirmSignupEmail(data.email, data.name, link), link);
  return {
    ok: true,
    message: sent
      ? `Conta criada. Enviamos um link de confirmação para ${data.email}: abra o e-mail para ativar a conta.`
      : "Conta criada, mas o e-mail de confirmação não saiu. Peça um link de acesso na tela de entrar.",
    demoLink,
  };
}

export async function loginAction(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const backend = authBackend();
  if (!backend) return UNAVAILABLE;
  const values = { email: text(form, "email") };
  const email = emailSchema.safeParse(values.email);
  const password = text(form, "password");
  if (!email.success || !password) {
    return { errors: { form: "Preencha o e-mail e a senha." }, values };
  }
  if (await limited("login", [await ipKey(), `email:${email.data}`], 10, 900)) {
    return { ...TOO_MANY, values };
  }
  const result = await backend.signInWithPassword(email.data, password);
  if (!result.ok) {
    const message =
      result.reason === "unconfirmed"
        ? "Confirme o seu e-mail antes de entrar: use o link que enviamos, ou peça um novo link de acesso abaixo."
        : result.reason === "invalid"
          ? "E-mail ou senha incorretos."
          : "Não foi possível entrar agora. Tente de novo em instantes.";
    return { errors: { form: message }, values };
  }
  redirect(safeNext(form.get("next")));
}

/** One answer for every address (no hint about who has an account). */
const LINK_SENT = (email: string) =>
  `Se existir uma conta com ${email}, enviamos um link para ela. Confira a caixa de entrada (e o spam).`;

export async function magicLinkAction(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const backend = authBackend();
  if (!backend) return UNAVAILABLE;
  const values = { email: text(form, "email") };
  const email = emailSchema.safeParse(values.email);
  if (!email.success) return { errors: { email: "Confira o e-mail digitado." }, values };
  if (await limited("link", [await ipKey(), `email:${email.data}`], 5, 3600)) {
    return { ...TOO_MANY, values };
  }
  const token = await backend.linkToken(email.data, "magiclink");
  let demoLink: string | undefined;
  if (token) {
    const link = confirmLink(token, "magiclink", safeNext(form.get("next")));
    demoLink = (await deliver(magicLinkEmail(email.data, link), link)).demoLink;
  }
  return { ok: true, message: LINK_SENT(email.data), demoLink };
}

export async function forgotPasswordAction(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const backend = authBackend();
  if (!backend) return UNAVAILABLE;
  const values = { email: text(form, "email") };
  const email = emailSchema.safeParse(values.email);
  if (!email.success) return { errors: { email: "Confira o e-mail digitado." }, values };
  if (await limited("recovery", [await ipKey(), `email:${email.data}`], 5, 3600)) {
    return { ...TOO_MANY, values };
  }
  const token = await backend.linkToken(email.data, "recovery");
  let demoLink: string | undefined;
  if (token) {
    const link = confirmLink(token, "recovery", "/conta/nova-senha");
    demoLink = (await deliver(recoveryEmail(email.data, link), link)).demoLink;
  }
  return { ok: true, message: LINK_SENT(email.data), demoLink };
}

export async function newPasswordAction(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const backend = authBackend();
  if (!backend) return UNAVAILABLE;
  if (!(await currentMember())) redirect("/entrar?erro=sessao");
  const password = passwordSchema.safeParse(text(form, "password"));
  if (!password.success) return { errors: { password: password.error.issues[0]!.message } };
  if (password.data !== text(form, "confirm")) {
    return { errors: { confirm: "As duas senhas não são iguais." } };
  }
  if (!(await backend.updatePassword(password.data))) {
    return { message: "Não foi possível trocar a senha agora. Tente de novo em instantes." };
  }
  redirect("/conta?ok=senha");
}

export async function onboardingAction(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const member = await currentMember();
  if (!member) redirect("/entrar");
  const values = {
    name: text(form, "name"),
    handle: text(form, "handle"),
    accept: form.get("accept") === "on" ? "on" : "",
  };
  const parsed = onboardingSchema.safeParse({ ...values, accept: form.get("accept") === "on" });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  try {
    await onboardMember(db(), member.user, parsed.data);
  } catch (e) {
    if (e instanceof HandleTakenError) {
      return { errors: { handle: "Esse apelido já está em uso. Escolha outro." }, values };
    }
    throw e;
  }
  redirect(safeNext(form.get("next")));
}

export async function googleAction(form: FormData) {
  const url = await authBackend()?.googleUrl(safeNext(form.get("next")));
  redirect(url ?? "/entrar?erro=google");
}

export async function signOutAction() {
  await authBackend()?.signOut();
  redirect("/");
}
