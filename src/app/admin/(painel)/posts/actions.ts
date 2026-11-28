"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { actorOf, requireStaff } from "@/lib/admin/auth";
import { formToPostInput, postFormSchema } from "@/lib/admin/post-form";
import {
  createPost,
  deleteDraft,
  restoreRevision,
  savePost,
  STATUS_LABEL,
} from "@/lib/admin/posts";
import { CONTENT_TAG } from "@/lib/content/queries";
import { db } from "@/lib/db/client";

export interface PostFormState {
  ok?: boolean;
  message?: string;
  status?: string;
  path?: string;
  slug?: string;
  errors?: Record<string, string>;
  /** Changes on every save so the form can show the result again. */
  at?: number;
}

const typeSchema = z.enum(["news", "feature", "guide", "page"]);

export async function createPostAction(form: FormData) {
  const staff = await requireStaff("content");
  const type = typeSchema.catch("news").parse(form.get("type"));
  const id = await createPost(db(), { type, authorId: staff.profileId, actor: actorOf(staff) });
  redirect(`/admin/posts/${id}`);
}

const MESSAGES: Record<string, string> = {
  save: "Alterações salvas.",
  review: "Enviado para revisão.",
  schedule: "Publicação agendada.",
  publish: "Publicado. Já está no site.",
  unpublish: "Despublicado: saiu do site e voltou a ser rascunho.",
};

export async function savePostAction(
  id: string,
  _prev: PostFormState,
  form: FormData,
): Promise<PostFormState> {
  const staff = await requireStaff("content");
  const parsed = postFormSchema.safeParse(formToPostInput(form));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      errors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { ok: false, message: "Confira os campos destacados.", errors, at: Date.now() };
  }
  try {
    const result = await savePost(db(), id, parsed.data, {
      profileId: staff.profileId,
      actor: actorOf(staff),
    });
    updateTag(CONTENT_TAG);
    return {
      ok: true,
      message: `${MESSAGES[parsed.data.action]} Situação: ${STATUS_LABEL[result.status] ?? result.status}.`,
      status: result.status,
      path: result.path,
      slug: result.slug,
      at: Date.now(),
    };
  } catch (e) {
    console.error("savePost failed", e);
    return { ok: false, message: "Não foi possível salvar agora. Tente de novo.", at: Date.now() };
  }
}

export async function restoreRevisionAction(form: FormData) {
  const staff = await requireStaff("content");
  const id = String(form.get("id"));
  const version = Number(form.get("version"));
  await restoreRevision(db(), id, version, { profileId: staff.profileId, actor: actorOf(staff) });
  updateTag(CONTENT_TAG);
  redirect(`/admin/posts/${id}?restaurado=${version}`);
}

export async function deleteDraftAction(form: FormData) {
  const staff = await requireStaff("content");
  const id = String(form.get("id"));
  try {
    await deleteDraft(db(), id, actorOf(staff));
  } catch {
    redirect(`/admin/posts/${id}?erro=excluir`);
  }
  redirect("/admin/posts?excluido=1");
}
