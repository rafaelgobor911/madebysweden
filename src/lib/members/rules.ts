/**
 * Pure rules of member accounts: handles, names, passwords and the versions of
 * the legal texts a member accepts. No I/O (testable).
 */
import { z } from "zod";

import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/auth/backend";

/** Same pattern as the database check on mbs.profiles.handle. */
export const HANDLE_RE = /^[a-z0-9][a-z0-9._-]{1,29}$/;

/** Handles nobody can take (site words and the bylines of press releases). */
export const RESERVED_HANDLES = new Set([
  "admin",
  "administrador",
  "moderador",
  "moderacao",
  "equipe",
  "suporte",
  "contato",
  "redacao",
  "mbs",
  "madebysweden",
  "made-by-sweden",
  "buymyvolvo",
  "volvo",
  "volvo-cars",
  "volvo-cars-global",
  "volvocars",
  "sistema",
  "anonimo",
  "usuario-removido",
]);

/** "João Silva" → "joao.silva": a starting suggestion for the handle field. */
export function suggestHandle(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/^[^a-z0-9]+/, "")
    .replace(/[._-]+$/, "")
    .slice(0, 30);
  return base.length >= 2 ? base : "";
}

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    HANDLE_RE,
    "Use de 2 a 30 caracteres: letras minúsculas, números, ponto, hífen ou sublinhado, começando por letra ou número.",
  )
  .refine((h) => !RESERVED_HANDLES.has(h), "Esse apelido é reservado. Escolha outro.");

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Escreva o seu nome (pelo menos 2 letras).")
  .max(80, "Nome com até 80 caracteres.");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Confira o e-mail digitado.").max(254));

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `A senha precisa de pelo menos ${PASSWORD_MIN} caracteres.`)
  .max(PASSWORD_MAX, `A senha pode ter até ${PASSWORD_MAX} caracteres.`);

export const signupSchema = z.object({
  name: nameSchema,
  handle: handleSchema,
  email: emailSchema,
  password: passwordSchema,
  accept: z.literal(
    true,
    "Para criar a conta, aceite os Termos de uso, a Política de privacidade e as Regras do fórum.",
  ),
});

export const onboardingSchema = z.object({
  name: nameSchema,
  handle: handleSchema,
  accept: z.literal(
    true,
    "Para continuar, aceite os Termos de uso, a Política de privacidade e as Regras do fórum.",
  ),
});

/**
 * Versions of the legal texts (the date of the current draft). When a text
 * changes, its version changes and members are asked to accept again.
 */
export const LEGAL_VERSIONS = {
  termos: "2026-11-30",
  privacidade: "2026-11-30",
  "regras-do-forum": "2026-11-30",
} as const;

/** Only internal paths ("/conta", "/forum/t/…") are accepted as "next". */
export function safeNext(value: unknown, fallback = "/conta"): string {
  const next = typeof value === "string" ? value.trim() : "";
  return /^\/(?!\/)[\w\-./?=&%#~]*$/.test(next) && !next.startsWith("/admin") ? next : fallback;
}

export type FieldErrors = Record<string, string>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
