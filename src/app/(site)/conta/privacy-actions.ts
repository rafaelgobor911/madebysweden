"use server";

import { redirect } from "next/navigation";

import { authBackend } from "@/lib/auth";
import { db } from "@/lib/db/client";
import {
  acceptCurrentLegal,
  deleteMemberData,
  savePreferences,
  StaffAccountError,
} from "@/lib/members/privacy";
import { safeNext } from "@/lib/members/rules";
import { requireMember } from "@/lib/members/session";
import { mediaStorage } from "@/lib/media/storage";

export async function savePreferencesAction(form: FormData) {
  const { profile } = await requireMember("/conta/preferencias");
  await savePreferences(db(), profile.id, {
    replies: form.get("replies") === "on",
    dailyDigest: form.get("dailyDigest") === "on",
    newsletter: form.get("newsletter") === "on",
  });
  redirect("/conta?ok=preferencias");
}

export async function acceptLegalAction(form: FormData) {
  const { profile } = await requireMember("/conta/termos", { legal: false });
  if (form.get("accept") !== "on") redirect("/conta/termos?erro=aceite");
  await acceptCurrentLegal(db(), profile.id);
  redirect(safeNext(form.get("next")));
}

/** Deletes the member's data in the MBS, after typing the handle to confirm. */
export async function deleteAccountAction(form: FormData) {
  const { user, profile } = await requireMember("/conta/dados", { legal: false });
  const typed = String(form.get("confirm") ?? "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "");
  if (typed !== profile.handle) redirect("/conta/dados?erro=confirmacao");
  try {
    await deleteMemberData(db(), mediaStorage(), profile.id, user.email);
  } catch (e) {
    if (e instanceof StaffAccountError) redirect("/conta/dados?erro=equipe");
    throw e;
  }
  await authBackend()?.signOut();
  redirect("/conta/excluida");
}
