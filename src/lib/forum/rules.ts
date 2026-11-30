/**
 * Pure rules of the forum: who may do what, the limits and the form schemas.
 * No I/O (unit-tested).
 */
import { z } from "zod";

import type { Role } from "@/lib/admin/access";

import type { TopicKind } from "./queries";

export const TOPIC_KINDS = [
  "discussion",
  "question",
  "project",
  "event",
] as const satisfies readonly TopicKind[];

/** Team roles with forum powers (pin, close, move, hide, edit anyone's post). */
export const isForumStaff = (role: Role) =>
  role === "admin" || role === "editor" || role === "moderator";

/** Per member, fixed windows (D-84). Moderation proper (first posts, links) is Phase 6. */
export const FORUM_RATE = {
  topics: { limit: 5, windowSeconds: 3600 },
  replies: { limit: 20, windowSeconds: 3600 },
  reactions: { limit: 120, windowSeconds: 3600 },
  photos: { limit: 30, windowSeconds: 86_400 },
  reports: { limit: 20, windowSeconds: 86_400 },
  parts: { limit: 5, windowSeconds: 86_400 },
} as const;

/** Stricter limits while the member is at the first level (plan 4.6, D-94). */
export const FORUM_RATE_NEW = {
  topics: { limit: 2, windowSeconds: 3600 },
  replies: { limit: 6, windowSeconds: 3600 },
} as const;

/** Name of the hidden field robots fill in (honeypot). */
export const HONEYPOT_FIELD = "website";

export interface ForumActor {
  profileId: string;
  handle: string;
  role: Role;
}

export const canEdit = (actor: ForumActor, authorId: string | null) =>
  isForumStaff(actor.role) || (authorId !== null && authorId === actor.profileId);

const optionalInt = (min: number, max: number, message: string) =>
  z.preprocess(
    (v) =>
      v === "" || v === null || v === undefined ? null : Number(String(v).replace(/\D/g, "")),
    z.number().int().min(min, message).max(max, message).nullable(),
  );

const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? v.trim() : null),
    z.string().max(max, `Use no máximo ${max} caracteres.`).nullable(),
  );

/** The topic form (new topic and editing). The body is validated by sanitizeForumBody. */
export const topicSchema = z
  .object({
    categoryId: z.string().uuid("Escolha a área do fórum."),
    kind: z.enum(TOPIC_KINDS, { message: "Escolha o tipo de tópico." }),
    title: z
      .string()
      .trim()
      .min(5, "O título precisa de pelo menos 5 caracteres.")
      .max(150, "Use no máximo 150 caracteres no título."),
    modelId: optionalText(40),
    year: optionalInt(1927, new Date().getFullYear() + 1, "Ano inválido."),
    engine: optionalText(60),
    km: optionalInt(0, 2_000_000, "Quilometragem inválida."),
    eventStartsAt: optionalText(40),
    eventPlace: optionalText(160),
  })
  .superRefine((v, ctx) => {
    if (v.kind !== "event") return;
    if (!v.eventStartsAt || Number.isNaN(parseLocalDateTime(v.eventStartsAt)?.getTime())) {
      ctx.addIssue({
        code: "custom",
        path: ["eventStartsAt"],
        message: "Informe a data e a hora do evento.",
      });
    }
  });

export type TopicFormInput = z.infer<typeof topicSchema>;

/**
 * "2026-12-14T09:00" from a datetime-local field, read as Brasília time
 * (America/Sao_Paulo has had no daylight saving since 2019: UTC−3).
 */
export function parseLocalDateTime(value: string | null): Date | null {
  if (!value) return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return null;
  const date = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00-03:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The inverse, to fill a datetime-local field. */
export function toLocalDateTime(date: Date | null): string {
  if (!date) return "";
  const local = new Date(date.getTime() - 3 * 3600_000);
  return local.toISOString().slice(0, 16);
}
