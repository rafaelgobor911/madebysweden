import { z } from "zod";

import type { BodyDoc } from "@/lib/content/body";
import { slugify } from "@/lib/content/body";

import { parseLocalDateTime } from "./schedule";

/** Loose structural check of the editor JSON (rendering ignores unknown nodes anyway). */
const nodeSchema: z.ZodType<unknown> = z.lazy(() =>
  z.object({
    type: z.string().max(40),
    attrs: z.record(z.string(), z.unknown()).optional(),
    content: z.array(nodeSchema).max(5000).optional(),
    marks: z
      .array(
        z.object({ type: z.string().max(20), attrs: z.record(z.string(), z.unknown()).optional() }),
      )
      .optional(),
    text: z.string().max(20000).optional(),
  }),
);

export const bodySchema = z.object({
  type: z.literal("doc"),
  content: z.array(nodeSchema).max(5000),
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .transform((v) => v || null)
  .refine(
    (v) => v === null || /^https?:\/\/\S+$/.test(v),
    "Use um endereço completo, começando com https://",
  );

export const POST_ACTIONS = ["save", "review", "schedule", "publish", "unpublish"] as const;
export type PostAction = (typeof POST_ACTIONS)[number];

export const postFormSchema = z
  .object({
    action: z.enum(POST_ACTIONS),
    type: z.enum(["news", "feature", "guide", "page"]),
    title: z
      .string()
      .trim()
      .min(1, "Escreva um título.")
      .max(200, "Título com até 200 caracteres."),
    slug: z.string().trim().max(120),
    dek: optionalText(300),
    body: z.string().max(1_000_000, "O texto ficou grande demais."),
    categoryId: z
      .string()
      .uuid()
      .or(z.literal(""))
      .transform((v) => v || null),
    tagIds: z.array(z.string().uuid()).max(30),
    modelIds: z.array(z.string().regex(/^[a-z0-9-]+$/)).max(30),
    featuredMediaId: z
      .string()
      .uuid()
      .or(z.literal(""))
      .transform((v) => v || null),
    socialMediaId: z
      .string()
      .uuid()
      .or(z.literal(""))
      .transform((v) => v || null),
    seoTitle: optionalText(70),
    seoDescription: optionalText(170),
    credit: optionalText(200),
    sourceName: optionalText(120),
    sourceUrl: optionalUrl,
    isPressRelease: z.boolean(),
    featured: z.boolean(),
    appliesModels: optionalText(200),
    appliesYears: optionalText(120),
    appliesEngines: optionalText(200),
    reviewedAt: z
      .string()
      .trim()
      .transform((v) => v || null)
      .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Data inválida."),
    scheduledFor: z.string().trim(),
  })
  .transform((v, ctx) => {
    const slug = slugify(v.slug || v.title);
    if (!slug) ctx.addIssue({ code: "custom", path: ["slug"], message: "Endereço inválido." });
    let body: BodyDoc = { type: "doc", content: [] };
    try {
      const parsed = bodySchema.safeParse(JSON.parse(v.body || '{"type":"doc","content":[]}'));
      if (parsed.success) body = parsed.data as BodyDoc;
      else
        ctx.addIssue({
          code: "custom",
          path: ["body"],
          message: "Não foi possível ler o texto do editor.",
        });
    } catch {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: "Não foi possível ler o texto do editor.",
      });
    }
    let scheduledFor: Date | null = null;
    if (v.action === "schedule") {
      scheduledFor = parseLocalDateTime(v.scheduledFor);
      if (!scheduledFor)
        ctx.addIssue({
          code: "custom",
          path: ["scheduledFor"],
          message: "Escolha a data e a hora da publicação.",
        });
      else if (scheduledFor.getTime() < Date.now() - 60_000)
        ctx.addIssue({
          code: "custom",
          path: ["scheduledFor"],
          message: "A data do agendamento já passou. Use Publicar agora.",
        });
    }
    const appliesTo =
      v.type === "guide" && (v.appliesModels || v.appliesYears || v.appliesEngines)
        ? {
            models: v.appliesModels ?? "",
            years: v.appliesYears ?? "",
            engines: v.appliesEngines ?? "",
          }
        : null;
    return {
      ...v,
      slug,
      body,
      scheduledFor,
      appliesTo,
      reviewedAt: v.type === "guide" ? v.reviewedAt : null,
    };
  });

export type PostInput = z.output<typeof postFormSchema>;

/** FormData → plain object for the schema. */
export function formToPostInput(form: FormData) {
  const s = (k: string) => String(form.get(k) ?? "");
  return {
    action: s("action"),
    type: s("type"),
    title: s("title"),
    slug: s("slug"),
    dek: s("dek"),
    body: s("body"),
    categoryId: s("categoryId"),
    tagIds: form.getAll("tagIds").map(String),
    modelIds: form.getAll("modelIds").map(String),
    featuredMediaId: s("featuredMediaId"),
    socialMediaId: s("socialMediaId"),
    seoTitle: s("seoTitle"),
    seoDescription: s("seoDescription"),
    credit: s("credit"),
    sourceName: s("sourceName"),
    sourceUrl: s("sourceUrl"),
    isPressRelease: form.get("isPressRelease") === "on",
    featured: form.get("featured") === "on",
    appliesModels: s("appliesModels"),
    appliesYears: s("appliesYears"),
    appliesEngines: s("appliesEngines"),
    reviewedAt: s("reviewedAt"),
    scheduledFor: s("scheduledFor"),
  };
}

/** Status after each button of the editor. */
export function nextStatus(action: PostAction, current: string): string {
  switch (action) {
    case "review":
      return "in_review";
    case "schedule":
      return "scheduled";
    case "publish":
      return "published";
    case "unpublish":
      return "draft";
    case "save":
      return current;
  }
}
