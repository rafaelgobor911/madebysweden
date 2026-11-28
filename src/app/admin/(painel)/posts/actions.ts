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
import type { SuggestInput, SuggestResult } from "@/components/admin/post-form";
import { AiError } from "@/lib/ai/claude";
import { suggestTaxonomy } from "@/lib/ai/suggest";
import { CONTENT_TAG } from "@/lib/content/queries";
import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";
import { anthropicClient } from "@/lib/releases/deps";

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

/** "Sugerir categoria, tags e modelos" in the editor (Claude; the editor accepts or not). */
export async function suggestTaxonomyAction(input: SuggestInput): Promise<SuggestResult> {
  await requireStaff("content");
  const env = serverEnv();
  const client = anthropicClient(env);
  if (!client) return { error: "A IA não está configurada (falta a chave da Anthropic)." };
  const text = {
    title: String(input.title ?? "").slice(0, 300),
    dek: String(input.dek ?? "").slice(0, 400),
    body: String(input.text ?? ""),
  };
  if (!text.title.trim() && !text.body.trim())
    return { error: "Escreva o título ou o texto primeiro." };

  const sql = db();
  const [categories, tags, models] = await Promise.all([
    sql<
      { id: string; slug: string; name: string }[]
    >`select id, slug, name from mbs.categories order by sort_order, name`,
    sql<
      { id: string; slug: string; name: string }[]
    >`select id, slug, name from mbs.tags order by name`,
    sql<{ id: string; name: string }[]>`
      select id, name from mbs.vehicle_models where brazil and parent_id is null order by sort_order`,
  ]);
  try {
    const { output } = await suggestTaxonomy(
      text,
      { categories, tags, models },
      { client: client.beta.messages, model: env.ANTHROPIC_MODEL_SUGGESTIONS },
    );
    return {
      categoryId: categories.find((c) => c.slug === output.category)?.id,
      tagIds: output.tags
        .map((slug) => tags.find((t) => t.slug === slug)?.id)
        .filter((id): id is string => !!id)
        .slice(0, 5),
      modelIds: output.models.filter((id) => models.some((m) => m.id === id)),
    };
  } catch (e) {
    if (e instanceof AiError) return { error: e.message };
    console.error("suggestion failed", e);
    return { error: "Não foi possível sugerir agora. Tente de novo em instantes." };
  }
}
