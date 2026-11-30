"use server";

import { redirect } from "next/navigation";

import { actorOf, requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db/client";
import {
  addBlockedDomain,
  addBlockedTerm,
  approveContent,
  dismissReports,
  hideContent,
  type Moderator,
  removeBlockedDomain,
  removeBlockedTerm,
  restoreContent,
  revokeSanction,
  type SanctionKind,
  sanctionMember,
  setFirstPostArea,
  setPartSettings,
  setReviewFirstPosts,
} from "@/lib/forum/moderation";
import { ForumError } from "@/lib/forum/write";

const str = (form: FormData, key: string, max = 1000) =>
  String(form.get(key) ?? "")
    .trim()
    .slice(0, max);
const UUID = /^[0-9a-f-]{36}$/;

async function moderator(): Promise<Moderator> {
  const staff = await requireStaff("moderation");
  return { profileId: staff.profileId, actor: actorOf(staff) };
}

/** Back to the page the form came from, with a message (or the error). */
function back(form: FormData, key: "ok" | "erro", message: string): never {
  const to = str(form, "back", 300);
  const url = new URL(
    to.startsWith("/admin/moderacao") ? to : "/admin/moderacao",
    "https://x.invalid",
  );
  url.searchParams.set(key, message);
  redirect(`${url.pathname}${url.search}`);
}

async function run(form: FormData, fn: () => Promise<unknown>, ok: string): Promise<never> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof ForumError) back(form, "erro", e.message);
    throw e;
  }
  back(form, "ok", ok);
}

function target(form: FormData) {
  const kind = str(form, "kind");
  const id = str(form, "id");
  if (!["topic", "post", "profile", "listing"].includes(kind) || !UUID.test(id)) return null;
  return { kind: kind as "topic" | "post" | "profile" | "listing", id };
}

export async function contentAction(form: FormData) {
  const mod = await moderator();
  const t = target(form);
  if (!t) back(form, "erro", "Post não encontrado.");
  const op = str(form, "op");
  if (op === "dismiss")
    return run(form, () => dismissReports(db(), mod, t), "Denúncias arquivadas.");
  if (t.kind === "profile") back(form, "erro", "Ação inválida para perfil.");
  const content = t as { kind: "topic" | "post" | "listing"; id: string };
  const ad = content.kind === "listing";
  const noun = ad ? "Anúncio" : "Post";
  const owner = ad ? "O vendedor foi avisado." : "O autor foi avisado.";
  if (op === "approve")
    return run(form, () => approveContent(db(), mod, content), `${noun} aprovado.`);
  if (op === "restore")
    return run(form, () => restoreContent(db(), mod, content), `${noun} restaurado.`);
  return run(
    form,
    () => hideContent(db(), mod, content, str(form, "reason", 500)),
    op === "reject"
      ? `${noun} recusado. ${owner}`
      : `${noun} ${ad ? "removido" : "ocultado"}. ${owner}`,
  );
}

export async function sanctionAction(form: FormData) {
  const mod = await moderator();
  const profileId = str(form, "profileId");
  const kind = str(form, "kind") as SanctionKind;
  if (!UUID.test(profileId) || !["warning", "suspension", "ban"].includes(kind)) {
    back(form, "erro", "Escolha a sanção.");
  }
  return run(
    form,
    () =>
      sanctionMember(db(), mod, profileId, {
        kind,
        reason: str(form, "reason"),
        days: Number(str(form, "days", 4)) || 7,
        hideAll: form.get("hideAll") === "on",
      }),
    "Sanção aplicada. O membro foi avisado.",
  );
}

export async function revokeAction(form: FormData) {
  const mod = await moderator();
  const id = Number(str(form, "sanctionId", 12));
  return run(form, () => revokeSanction(db(), mod, id), "Sanção revogada.");
}

export async function termAction(form: FormData) {
  const mod = await moderator();
  if (str(form, "op") === "remove") {
    return run(
      form,
      () => removeBlockedTerm(db(), mod, Number(str(form, "id", 12))),
      "Termo removido.",
    );
  }
  const action = str(form, "action") === "block" ? "block" : "review";
  return run(form, () => addBlockedTerm(db(), mod, str(form, "term", 80), action), "Termo salvo.");
}

export async function domainAction(form: FormData) {
  const mod = await moderator();
  if (str(form, "op") === "remove") {
    return run(
      form,
      () => removeBlockedDomain(db(), mod, Number(str(form, "id", 12))),
      "Domínio removido.",
    );
  }
  return run(
    form,
    () => addBlockedDomain(db(), mod, str(form, "domain", 253), str(form, "note", 200) || null),
    "Domínio bloqueado.",
  );
}

export async function partsSettingAction(form: FormData) {
  const mod = await moderator();
  return run(
    form,
    () =>
      setPartSettings(db(), mod, {
        days: Number(str(form, "days", 4)),
        minLevel: Number(str(form, "level", 2)),
      }),
    "Configuração dos classificados salva.",
  );
}

export async function reviewSettingAction(form: FormData) {
  const mod = await moderator();
  return run(
    form,
    async () => {
      await setReviewFirstPosts(db(), mod, Number(str(form, "count", 3)));
      await setFirstPostArea(db(), mod, str(form, "area", 80));
    },
    "Configuração salva.",
  );
}
