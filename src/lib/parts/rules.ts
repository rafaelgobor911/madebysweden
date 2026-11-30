/**
 * Pure rules of the parts classifieds (plan 4.7): the form, prices, phones and
 * labels. No I/O (unit-tested).
 */
import { z } from "zod";

export const CONDITIONS = {
  new: "Nova",
  used: "Usada",
  refurbished: "Recondicionada",
} as const;
export type Condition = keyof typeof CONDITIONS;

export const STATUS_LABEL = {
  pending: "Aguardando a equipe",
  active: "Ativo",
  sold: "Vendido",
  expired: "Expirado",
  removed: "Removido pela equipe",
} as const;
export type PartStatus = keyof typeof STATUS_LABEL;

export const UFS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

export const PART_LIMITS = { photos: 8, models: 10, description: 4000 } as const;

/** Days before expiry when the seller is told to renew. */
export const EXPIRY_WARNING_DAYS = 7;

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

export const formatPrice = (cents: number | null) =>
  cents === null ? "A combinar" : brl.format(Math.round(cents / 100));

/** "1.250", "1250,00", "R$ 1.250,50" → cents; null when empty. NaN when invalid. */
export function parsePrice(value: string): number | null {
  const raw = value.replace(/R\$|\s/g, "");
  if (!raw) return null;
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(raw)) return Number.NaN;
  const [int, dec = ""] = raw.replace(/\./g, "").split(",");
  return Number(int) * 100 + Number(dec.padEnd(2, "0"));
}

/**
 * Brazilian mobile/landline as E.164 (+55 + area code + number), or null when
 * it doesn't look like one. Accepts "(41) 99999-0000", "41999990000", "+55 41 …".
 */
export function normalizeWhatsapp(value: string): string | null {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[1-9][0-9]{9,10}$/.test(digits)) return null;
  return `+55${digits}`;
}

/** "+5541999990000" → "(41) 99999-0000" */
export function formatPhone(e164: string): string {
  const d = e164.replace(/^\+55/, "");
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  return rest.length === 9
    ? `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`
    : `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
}

/** WhatsApp link with a first message that names the ad. */
export const whatsappLink = (e164: string, title: string) =>
  `https://wa.me/${e164.replace(/\D/g, "")}?text=${encodeURIComponent(
    `Olá! Vi o seu anúncio "${title}" no Made by Sweden.`,
  )}`;

export const partPath = (p: { slug: string; number: number }) =>
  `/pecas/${p.slug ? `${p.slug}-` : ""}${p.number}`;

/** "rodas-19-xc60-2207" → 2207 */
export function partNumber(param: string): number | null {
  let value = param;
  try {
    value = decodeURIComponent(param);
  } catch {
    // malformed escape: read it as it is
  }
  const m = value.match(/(?:^|-)(\d{1,9})$/);
  return m ? Number(m[1]) : null;
}

/** "XC60 (2018 a 2025)", "S60 (desde 2011)", "EX30" */
export function fitLabel(m: { name: string; yearFrom: number | null; yearTo: number | null }) {
  if (m.yearFrom && m.yearTo) {
    return m.yearFrom === m.yearTo
      ? `${m.name} (${m.yearFrom})`
      : `${m.name} (${m.yearFrom} a ${m.yearTo})`;
  }
  if (m.yearFrom) return `${m.name} (desde ${m.yearFrom})`;
  if (m.yearTo) return `${m.name} (até ${m.yearTo})`;
  return m.name;
}

const year = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
  z.number().int().min(1927, "Ano inválido.").max(2100, "Ano inválido.").nullable(),
);

export const fitSchema = z
  .object({ modelId: z.string().regex(/^[a-z0-9-]+$/), yearFrom: year, yearTo: year })
  .refine((f) => !f.yearFrom || !f.yearTo || f.yearTo >= f.yearFrom, {
    message: "O ano final vem depois do inicial.",
  });

const optional = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? v.trim() : null),
    z.string().max(max, `Use no máximo ${max} caracteres.`).nullable(),
  );

/** The ad form. Price "" with "a combinar" checked is null; photos are validated by the server. */
export const partSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, "O título precisa de pelo menos 5 caracteres.")
      .max(120, "Use no máximo 120 caracteres no título."),
    categoryId: z.string().regex(/^[a-z0-9-]+$/, "Escolha a categoria."),
    condition: z.enum(["new", "used", "refurbished"], { message: "Escolha o estado da peça." }),
    price: z.string().trim().max(20),
    negotiable: z.boolean(),
    partNumber: optional(60),
    city: z.string().trim().min(2, "Informe a cidade.").max(80),
    uf: z.enum(UFS, { message: "Escolha o estado (UF)." }),
    whatsapp: optional(30),
    email: optional(120),
    description: z
      .string()
      .trim()
      .min(10, "Descreva a peça em pelo menos 10 caracteres.")
      .max(PART_LIMITS.description, `Use no máximo ${PART_LIMITS.description} caracteres.`),
    fits: z
      .array(fitSchema)
      .min(1, "Diga em pelo menos um modelo a peça serve.")
      .max(PART_LIMITS.models),
  })
  .superRefine((v, ctx) => {
    const price = parsePrice(v.price);
    if (!v.negotiable && price === null) {
      ctx.addIssue({
        code: "custom",
        path: ["price"],
        message: "Informe o preço ou marque “a combinar”.",
      });
    }
    if (Number.isNaN(price) || (price !== null && (price < 100 || price > 100_000_000))) {
      ctx.addIssue({
        code: "custom",
        path: ["price"],
        message: "Preço inválido. Ex.: 1.250 ou 89,90.",
      });
    }
    if (!v.whatsapp && !v.email) {
      ctx.addIssue({
        code: "custom",
        path: ["whatsapp"],
        message: "Informe um WhatsApp ou um e-mail para contato.",
      });
    }
    if (v.whatsapp && !normalizeWhatsapp(v.whatsapp)) {
      ctx.addIssue({
        code: "custom",
        path: ["whatsapp"],
        message: "WhatsApp inválido. Ex.: (41) 99999-0000.",
      });
    }
    if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) {
      ctx.addIssue({ code: "custom", path: ["email"], message: "E-mail inválido." });
    }
    if (new Set(v.fits.map((f) => f.modelId)).size !== v.fits.length) {
      ctx.addIssue({ code: "custom", path: ["fits"], message: "Cada modelo aparece uma vez." });
    }
  })
  .transform((v) => ({
    ...v,
    priceCents: v.negotiable ? null : parsePrice(v.price),
    whatsapp: v.whatsapp ? normalizeWhatsapp(v.whatsapp) : null,
    email: v.email ? v.email.toLowerCase() : null,
  }));

export type PartInput = z.output<typeof partSchema>;
