"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { ROLES } from "@/lib/admin/access";
import { actorOf, requireStaff } from "@/lib/admin/auth";
import {
  deleteCategory,
  deleteTag,
  setRoleByEmail,
  setSetting,
  updateModel,
  upsertCategory,
  upsertTag,
} from "@/lib/admin/catalog";
import { slugify } from "@/lib/content/body";
import { CONTENT_TAG } from "@/lib/content/queries";
import { db } from "@/lib/db/client";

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

export async function saveModelAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const id = str(form, "id", 40);
  const family = z
    .enum(["atual", "eletricos", "2000-2018", "classicos"])
    .catch("atual")
    .parse(str(form, "family"));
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
    { name: str(form, "name", 60) || id, family, intro: str(form, "intro", 600) || null, engines },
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
  await setRoleByEmail(db(), email.data, role.data, actorOf(staff));
  redirect("/admin/usuarios?salvo=1");
}
