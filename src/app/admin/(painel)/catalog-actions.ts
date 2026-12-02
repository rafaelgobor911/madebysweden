"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { isAdminEmail, ROLES } from "@/lib/admin/access";
import { actorOf, requireStaff } from "@/lib/admin/auth";
import {
  createModel,
  deleteCategory,
  deleteGeneration,
  deleteTag,
  profileEmail,
  saveGeneration,
  setRoleByEmail,
  setRoleById,
  setSetting,
  updateModel,
  upsertCategory,
  upsertTag,
} from "@/lib/admin/catalog";
import { slugify } from "@/lib/content/body";
import { CONTENT_TAG } from "@/lib/content/queries";
import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";

const str = (form: FormData, key: string, max = 200) =>
  String(form.get(key) ?? "")
    .trim()
    .slice(0, max);
const uuidOrNull = (v: string) => (/^[0-9a-f-]{36}$/.test(v) ? v : null);

function isUniqueViolation(e: unknown) {
  return (
    typeof e === "object" && e !== null && "code" in e && (e as { code: string }).code === "23505"
  );
}

export async function saveCategoryAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const name = str(form, "name", 80);
  const slug = slugify(str(form, "slug") || name);
  if (!name || !slug) redirect("/admin/categorias?erro=nome");
  try {
    await upsertCategory(
      db(),
      {
        id: uuidOrNull(str(form, "id")),
        name,
        slug,
        description: str(form, "description", 300) || null,
      },
      actorOf(staff),
    );
  } catch (e) {
    if (isUniqueViolation(e)) redirect("/admin/categorias?erro=duplicado");
    throw e;
  }
  updateTag(CONTENT_TAG);
  redirect("/admin/categorias?salvo=categoria");
}

export async function deleteCategoryAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const id = uuidOrNull(str(form, "id"));
  if (id) await deleteCategory(db(), id, actorOf(staff));
  updateTag(CONTENT_TAG);
  redirect("/admin/categorias?salvo=excluida");
}

export async function saveTagAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const name = str(form, "name", 60);
  const slug = slugify(str(form, "slug") || name);
  if (!name || !slug) redirect("/admin/categorias?erro=nome");
  try {
    await upsertTag(db(), { id: uuidOrNull(str(form, "id")), name, slug }, actorOf(staff));
  } catch (e) {
    if (isUniqueViolation(e)) redirect("/admin/categorias?erro=duplicado");
    throw e;
  }
  updateTag(CONTENT_TAG);
  redirect("/admin/categorias?salvo=tag");
}

export async function deleteTagAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const id = uuidOrNull(str(form, "id"));
  if (id) await deleteTag(db(), id, actorOf(staff));
  updateTag(CONTENT_TAG);
  redirect("/admin/categorias?salvo=excluida");
}

const familyOf = (form: FormData) =>
  z
    .enum(["atual", "eletricos", "2000-2018", "classicos"])
    .catch("atual")
    .parse(str(form, "family"));

/** First Volvo car: 1927. A generation may be announced a couple of years ahead. */
const year = z.coerce
  .number()
  .int()
  .min(1927)
  .max(new Date().getFullYear() + 2);

export async function createModelAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const name = str(form, "name", 60);
  const id = slugify(str(form, "id", 40) || name).slice(0, 40);
  if (!name || !id) redirect("/admin/modelos?erro=nome");
  const created = await createModel(
    db(),
    { id, name, family: familyOf(form), brazil: form.get("brazil") === "on" },
    actorOf(staff),
  );
  if (!created) redirect("/admin/modelos?erro=duplicado");
  updateTag(CONTENT_TAG);
  redirect(`/admin/modelos/${id}?salvo=criado`);
}

export async function saveGenerationAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const modelId = str(form, "modelId", 40);
  const back = `/admin/modelos/${encodeURIComponent(modelId)}`;
  const name = str(form, "name", 60);
  const start = year.safeParse(str(form, "yearStart"));
  const endRaw = str(form, "yearEnd");
  const end = endRaw ? year.safeParse(endRaw) : null;
  if (!name || !start.success || (end && !end.success)) redirect(`${back}?erro=geracao#geracoes`);
  const yearEnd = end?.success ? end.data : null;
  if (yearEnd !== null && yearEnd < start.data) redirect(`${back}?erro=anos#geracoes`);
  const id = str(form, "id", 100);
  await saveGeneration(
    db(),
    modelId,
    {
      id: /^[a-z0-9-]+$/.test(id) ? id : null,
      name,
      yearStart: start.data,
      yearEnd,
      platform: str(form, "platform", 40) || null,
    },
    actorOf(staff),
  );
  updateTag(CONTENT_TAG);
  redirect(`${back}?salvo=geracao#geracoes`);
}

export async function deleteGenerationAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const modelId = str(form, "modelId", 40);
  const id = str(form, "id", 100);
  if (/^[a-z0-9-]+$/.test(id)) await deleteGeneration(db(), modelId, id, actorOf(staff));
  updateTag(CONTENT_TAG);
  redirect(`/admin/modelos/${encodeURIComponent(modelId)}?salvo=geracao-excluida#geracoes`);
}

export async function saveModelAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const id = str(form, "id", 40);
  const family = familyOf(form);
  const engines = form
    .getAll("engineName")
    .map((n, i) => ({
      name: String(n).trim().slice(0, 30),
      fuel: String(form.getAll("engineFuel")[i] ?? "")
        .trim()
        .slice(0, 60),
    }))
    .filter((e) => e.name);
  await updateModel(
    db(),
    id,
    {
      name: str(form, "name", 60) || id,
      family,
      brazil: form.get("brazil") === "on",
      intro: str(form, "intro", 600) || null,
      engines,
    },
    actorOf(staff),
  );
  updateTag(CONTENT_TAG);
  redirect(`/admin/modelos/${id}?salvo=1`);
}

export async function setAdsAction(form: FormData) {
  const staff = await requireStaff("settings");
  await setSetting(db(), "ads_enabled", form.get("ads_enabled") === "on", actorOf(staff));
  updateTag(CONTENT_TAG);
  redirect("/admin/configuracoes?salvo=1");
}

export async function setRoleAction(form: FormData) {
  const staff = await requireStaff("users");
  const email = z.email().safeParse(str(form, "email", 254).toLowerCase());
  const role = z.enum(ROLES).safeParse(str(form, "role"));
  if (!email.success || !role.success) redirect("/admin/usuarios?erro=dados");
  if (email.data === staff.email && role.data !== "admin") redirect("/admin/usuarios?erro=proprio");
  if (role.data !== "admin" && isAdminEmail(email.data, serverEnv().ADMIN_EMAILS)) {
    redirect("/admin/usuarios?erro=lista");
  }
  await setRoleByEmail(db(), email.data, role.data, actorOf(staff));
  redirect("/admin/usuarios?salvo=1");
}

/** The role picker on each row of the people table. */
export async function setProfileRoleAction(form: FormData) {
  const staff = await requireStaff("users");
  const id = uuidOrNull(str(form, "id"));
  const role = z.enum(ROLES).safeParse(str(form, "role"));
  if (!id || !role.success) redirect("/admin/usuarios?erro=dados");
  if (id === staff.profileId && role.data !== "admin") redirect("/admin/usuarios?erro=proprio");
  const email = await profileEmail(db(), id);
  if (email === undefined) redirect("/admin/usuarios?erro=dados");
  if (role.data !== "admin" && isAdminEmail(email, serverEnv().ADMIN_EMAILS)) {
    redirect("/admin/usuarios?erro=lista");
  }
  await setRoleById(db(), id, role.data, actorOf(staff));
  redirect("/admin/usuarios?salvo=1");
}
