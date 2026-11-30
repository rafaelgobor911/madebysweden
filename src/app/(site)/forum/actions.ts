"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";
import { ForumBodyError } from "@/lib/forum/body";
import {
  type Moderator,
  type ReportReason,
  REPORT_REASONS,
  approveContent,
  hideContent,
  reportContent,
  restoreContent,
} from "@/lib/forum/moderation";
import {
  FORUM_RATE,
  FORUM_RATE_NEW,
  type ForumActor,
  HONEYPOT_FIELD,
  isForumStaff,
  topicSchema,
} from "@/lib/forum/rules";
import { forumWriter } from "@/lib/forum/session";
import { memberGate } from "@/lib/forum/standing";
import { clientIp } from "@/lib/members/session";
import { TURNSTILE_FIELD, verifyTurnstile } from "@/lib/security/turnstile";
import {
  createReply,
  createTopic,
  deleteReply,
  editReply,
  editTopic,
  ForumError,
  setFollowing,
  setSolution,
  type StaffAction,
  staffTopic,
  toggleReaction,
} from "@/lib/forum/write";
import { hashKey, overLimit } from "@/lib/members/rate-limit";

export interface ForumFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
  /** Anchor of the reply just sent (the page is refreshed in place). */
  sent?: string;
}

const UUID = /^[0-9a-f-]{36}$/;
const str = (form: FormData, key: string) => String(form.get(key) ?? "");

async function writer(next: string): Promise<ForumActor> {
  const actor = await forumWriter();
  if (!actor) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return actor;
}

async function limited(actor: ForumActor, what: keyof typeof FORUM_RATE, newMember = false) {
  const { limit, windowSeconds } =
    newMember && (what === "topics" || what === "replies")
      ? FORUM_RATE_NEW[what]
      : FORUM_RATE[what];
  const key = `forum-${what}:${hashKey(serverEnv().HASH_SALT ?? "mbs", actor.profileId)}`;
  return overLimit(db(), key, limit, windowSeconds);
}

/**
 * Before a topic or reply: the honeypot, the sanction, the frequency (stricter
 * at the first level) and, on a member's first post, the anti-robot check.
 */
async function preflight(
  actor: ForumActor,
  form: FormData,
  what: "topics" | "replies",
): Promise<string | null> {
  if (str(form, HONEYPOT_FIELD)) return "Não foi possível enviar. Tente de novo.";
  let gate;
  try {
    gate = await memberGate(db(), actor, ForumError);
  } catch (e) {
    return e instanceof Error ? e.message : "Sua conta não pode publicar agora.";
  }
  if (await limited(actor, what, !gate.staff && gate.level.level === 0)) return RATE_MESSAGE[what];
  if (gate.firstPost && !(await verifyTurnstile(form.get(TURNSTILE_FIELD), await clientIp()))) {
    return "Confirme a verificação contra robôs e envie de novo.";
  }
  return null;
}

const RATE_MESSAGE = {
  topics: "Você abriu muitos tópicos na última hora. Espere um pouco e tente de novo.",
  replies: "Você respondeu muitas vezes na última hora. Espere um pouco e tente de novo.",
  reactions: "Muitas reações seguidas. Espere um pouco.",
  photos: "",
  reports: "Você mandou muitas denúncias hoje. A equipe já está olhando.",
  parts: "",
};

function formValues(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
}

function failure(e: unknown, values?: Record<string, string>): ForumFormState {
  if (e instanceof ForumError || e instanceof ForumBodyError) return { error: e.message, values };
  console.error("forum write failed", e);
  return { error: "Não foi possível salvar agora. Tente de novo em instantes.", values };
}

function parseTopic(form: FormData) {
  const parsed = topicSchema.safeParse({
    categoryId: str(form, "categoryId"),
    kind: str(form, "kind"),
    title: str(form, "title"),
    modelId: str(form, "modelId"),
    year: str(form, "year"),
    engine: str(form, "engine"),
    km: str(form, "km"),
    eventStartsAt: str(form, "eventStartsAt"),
    eventPlace: str(form, "eventPlace"),
  });
  if (parsed.success) return { data: parsed.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return { fieldErrors };
}

// --- Topics -----------------------------------------------------------------------------

export async function createTopicAction(
  _prev: ForumFormState,
  form: FormData,
): Promise<ForumFormState> {
  const actor = await writer("/forum/novo");
  const values = formValues(form);
  const parsed = parseTopic(form);
  if (!parsed.data) return { fieldErrors: parsed.fieldErrors, values };
  const blocked = await preflight(actor, form, "topics");
  if (blocked) return { error: blocked, values };
  let path: string;
  try {
    path = (await createTopic(db(), actor, parsed.data, str(form, "body"))).path;
  } catch (e) {
    return failure(e, values);
  }
  redirect(path);
}

export async function editTopicAction(
  topicId: string,
  _prev: ForumFormState,
  form: FormData,
): Promise<ForumFormState> {
  const actor = await writer("/forum");
  const values = formValues(form);
  const parsed = parseTopic(form);
  if (!parsed.data) return { fieldErrors: parsed.fieldErrors, values };
  let path: string;
  try {
    path = (await editTopic(db(), actor, topicId, parsed.data, str(form, "body"))).path;
  } catch (e) {
    return failure(e, values);
  }
  redirect(path);
}

// --- Replies ----------------------------------------------------------------------------

export async function replyAction(
  topicId: string,
  _prev: ForumFormState,
  form: FormData,
): Promise<ForumFormState> {
  const actor = await writer(str(form, "path") || "/forum");
  const values = formValues(form);
  const blocked = await preflight(actor, form, "replies");
  if (blocked) return { error: blocked, values };
  let id: string;
  try {
    const quote = str(form, "quote");
    id = (
      await createReply(db(), actor, topicId, str(form, "body"), UUID.test(quote) ? quote : null)
    ).id;
  } catch (e) {
    return failure(e, values);
  }
  // Same page: refresh it in place (a redirect to the same address with a new
  // #anchor is only a scroll for the router) and let the form scroll to the reply.
  refresh();
  return { sent: `post-${id}` };
}

export async function editReplyAction(
  postId: string,
  _prev: ForumFormState,
  form: FormData,
): Promise<ForumFormState> {
  const actor = await writer("/forum");
  const values = formValues(form);
  let path: string;
  try {
    path = (await editReply(db(), actor, postId, str(form, "body"))).path;
  } catch (e) {
    return failure(e, values);
  }
  redirect(path);
}

export async function deleteReplyAction(form: FormData) {
  const actor = await writer("/forum");
  const postId = str(form, "postId");
  if (!UUID.test(postId)) return;
  await deleteReply(db(), actor, postId).catch((e) => {
    if (!(e instanceof ForumError)) throw e;
  });
  refresh();
}

// --- Reactions, solution, following, staff ---------------------------------------------------

export async function reactAction(form: FormData) {
  const path = str(form, "path") || "/forum";
  const actor = await writer(path);
  const kind = str(form, "targetKind") === "topic" ? "topic" : "post";
  const id = str(form, "targetId");
  const reaction = str(form, "reaction") === "useful" ? "useful" : "like";
  if (!UUID.test(id) || (await limited(actor, "reactions"))) return;
  await toggleReaction(db(), actor, { kind, id }, reaction).catch((e) => {
    if (!(e instanceof ForumError)) throw e;
  });
  refresh();
}

export async function solutionAction(form: FormData) {
  const actor = await writer(str(form, "path") || "/forum");
  const topicId = str(form, "topicId");
  const postId = str(form, "postId");
  if (!UUID.test(topicId)) return;
  await setSolution(db(), actor, topicId, UUID.test(postId) ? postId : null).catch((e) => {
    if (!(e instanceof ForumError)) throw e;
  });
  refresh();
}

export async function followAction(form: FormData) {
  const actor = await writer(str(form, "path") || "/forum");
  const on = str(form, "on") === "1";
  const topicId = str(form, "topicId");
  const categoryId = str(form, "categoryId");
  if (UUID.test(topicId)) await setFollowing(db(), actor.profileId, { topicId }, on);
  else if (UUID.test(categoryId)) await setFollowing(db(), actor.profileId, { categoryId }, on);
  refresh();
}

export async function staffAction(form: FormData) {
  const actor = await writer(str(form, "path") || "/forum");
  const topicId = str(form, "topicId");
  const op = str(form, "op");
  const move = str(form, "categoryId");
  if (!UUID.test(topicId)) return;
  const action: StaffAction | null =
    op === "move" && UUID.test(move)
      ? { move }
      : ((["pin", "unpin", "close", "open", "hide"] as const).find((a) => a === op) ?? null);
  if (!action) return;
  const done = await staffTopic(db(), actor, topicId, action).catch((e) => {
    if (e instanceof ForumError) return null;
    throw e;
  });
  // A hidden topic is gone: back to the forum. Anything else changes this page.
  if (action === "hide" && done) redirect("/forum");
  refresh();
}

// --- Reports and the team's quick actions in the topic -------------------------------------------

export async function reportAction(_prev: ForumFormState, form: FormData): Promise<ForumFormState> {
  const back = str(form, "back") || "/forum";
  const actor = await writer(back);
  const kind = str(form, "kind");
  const id = str(form, "id");
  const reason = str(form, "reason") as ReportReason;
  if (!["topic", "post", "profile", "listing"].includes(kind) || !UUID.test(id)) {
    return { error: "Não encontramos o que você quer denunciar." };
  }
  if (!(reason in REPORT_REASONS)) return { error: "Escolha o motivo da denúncia." };
  if (await limited(actor, "reports")) return { error: RATE_MESSAGE.reports };
  try {
    await reportContent(
      db(),
      actor,
      { kind: kind as "topic" | "post" | "profile" | "listing", id },
      reason,
      str(form, "details") || null,
    );
  } catch (e) {
    return failure(e);
  }
  const url = new URL(back, "https://x.invalid");
  url.searchParams.set("denuncia", "enviada");
  redirect(`${url.pathname}${url.search}${url.hash}`);
}

/** Approve, hide or restore a post from the topic page (team only, member session). */
export async function moderateAction(form: FormData) {
  const actor = await writer(str(form, "path") || "/forum");
  if (!isForumStaff(actor.role)) return;
  const kind = str(form, "kind") === "topic" ? "topic" : "post";
  const id = str(form, "id");
  if (!UUID.test(id)) return;
  const mod: Moderator = { profileId: actor.profileId, actor: `member:${actor.profileId}` };
  const op = str(form, "op");
  const target = { kind, id } as const;
  await (
    op === "approve"
      ? approveContent(db(), mod, target)
      : op === "restore"
        ? restoreContent(db(), mod, target)
        : hideContent(db(), mod, target, str(form, "reason"))
  ).catch((e) => {
    if (!(e instanceof ForumError)) throw e;
  });
  refresh();
}
