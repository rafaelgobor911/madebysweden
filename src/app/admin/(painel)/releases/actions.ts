"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { actorOf, requireStaff } from "@/lib/admin/auth";
import {
  deleteTerm,
  discardRelease,
  requeueRelease,
  saveSource,
  saveTerm,
} from "@/lib/admin/releases";
import { CONTENT_TAG } from "@/lib/content/queries";
import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";
import { readDeps, translateDeps } from "@/lib/releases/deps";
import { readReleases } from "@/lib/releases/ingest";
import { translateReleases } from "@/lib/releases/pipeline";

const str = (form: FormData, key: string, max = 200) =>
  String(form.get(key) ?? "")
    .trim()
    .slice(0, max);
const uuid = (v: string) => (/^[0-9a-f-]{36}$/.test(v) ? v : null);

export async function discardReleaseAction(form: FormData) {
  const staff = await requireStaff("content");
  const id = uuid(str(form, "id"));
  if (!id) redirect("/admin/releases");
  await discardRelease(db(), id, actorOf(staff));
  updateTag(CONTENT_TAG);
  redirect(`/admin/releases/${id}?ok=descartado`);
}

export async function requeueReleaseAction(form: FormData) {
  const staff = await requireStaff("content");
  const id = uuid(str(form, "id"));
  if (!id) redirect("/admin/releases");
  await requeueRelease(db(), id, actorOf(staff));
  redirect(`/admin/releases/${id}?ok=fila`);
}

/** "Traduzir agora": runs the translation of this release in the request (up to a minute or two). */
export async function translateNowAction(form: FormData) {
  await requireStaff("content");
  const id = uuid(str(form, "id"));
  if (!id) redirect("/admin/releases");
  const sql = db();
  await requeueRelease(sql, id, "panel:translate-now");
  const deps = translateDeps(serverEnv());
  if (!deps.translate) redirect(`/admin/releases/${id}?erro=sem-chave`);
  const result = await translateReleases(sql, { ...deps, releaseId: id, limit: 1 });
  updateTag(CONTENT_TAG);
  if (result.status === "skipped") redirect(`/admin/releases/${id}?erro=ocupado`);
  redirect(`/admin/releases/${id}?ok=traduzido`);
}

/**
 * "Verificar a caixa agora": the same as a scheduled round (read the mailbox,
 * translate up to two new releases), without waiting for the next one.
 */
export async function checkMailboxNowAction() {
  await requireStaff("content");
  const env = serverEnv();
  const sql = db();
  const read = await readReleases(sql, readDeps(env));
  if (read.status === "error") redirect(`/admin/releases?erro=leitura`);
  if (typeof read.stats.skipped === "string") redirect(`/admin/releases?erro=sem-caixa`);
  const deps = translateDeps(env);
  let translated = 0;
  if (deps.translate) {
    const result = await translateReleases(sql, deps);
    translated = Number(result.stats.translated ?? 0);
    updateTag(CONTENT_TAG);
  }
  const fresh = Number(read.stats.releases ?? 0);
  redirect(`/admin/releases?ok=verificado&novos=${fresh}&traduzidos=${translated}`);
}

export async function saveTermAction(form: FormData) {
  const staff = await requireStaff("content");
  const term = str(form, "term", 80);
  if (!term) redirect("/admin/releases/glossario?erro=termo");
  const keep = form.get("keep") === "on";
  const translation = keep ? null : str(form, "translation", 120) || null;
  if (!keep && !translation) redirect("/admin/releases/glossario?erro=traducao");
  const saved = await saveTerm(
    db(),
    { id: uuid(str(form, "id")), term, translation, note: str(form, "note", 200) || null },
    actorOf(staff),
  );
  redirect(`/admin/releases/glossario?${saved ? "ok=salvo" : "erro=duplicado"}`);
}

export async function deleteTermAction(form: FormData) {
  const staff = await requireStaff("content");
  const id = uuid(str(form, "id"));
  if (id) await deleteTerm(db(), id, actorOf(staff));
  redirect("/admin/releases/glossario?ok=excluido");
}

const PATTERN = /^(@[a-z0-9.-]+\.[a-z]{2,}|[^\s@]+@[a-z0-9.-]+\.[a-z]{2,})$/;

export async function saveSourceAction(form: FormData) {
  const staff = await requireStaff("settings");
  const fromPattern = str(form, "fromPattern", 254).toLowerCase();
  const name = str(form, "name", 80);
  const sourceName = str(form, "sourceName", 80);
  if (!name || !sourceName) redirect("/admin/releases/fontes?erro=nome");
  if (!PATTERN.test(fromPattern)) redirect("/admin/releases/fontes?erro=remetente");
  await saveSource(
    db(),
    {
      id: uuid(str(form, "id")),
      name,
      fromPattern,
      subjectContains: str(form, "subjectContains", 120) || null,
      sourceName,
      credit: str(form, "credit", 200) || "Foto: Volvo Cars / divulgação",
      active: form.get("active") === "on",
    },
    actorOf(staff),
  );
  redirect("/admin/releases/fontes?ok=salvo");
}
