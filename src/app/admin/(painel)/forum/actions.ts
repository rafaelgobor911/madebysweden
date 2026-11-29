"use server";

import { redirect } from "next/navigation";

import { actorOf, requireStaff } from "@/lib/admin/auth";
import { deleteForumCategory, ForumAdminError, saveForumCategory } from "@/lib/admin/forum";
import { slugify } from "@/lib/content/body";
import { db } from "@/lib/db/client";

const str = (form: FormData, key: string, max = 200) =>
  String(form.get(key) ?? "")
    .trim()
    .slice(0, max);

export async function saveForumCategoryAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const id = str(form, "id");
  const name = str(form, "name", 80);
  const slug = slugify(str(form, "slug") || name);
  if (!name || !slug) redirect("/admin/forum?erro=nome");
  const sort = Number(str(form, "sortOrder"));
  try {
    await saveForumCategory(
      db(),
      {
        id: /^[0-9a-f-]{36}$/.test(id) ? id : null,
        sectionId: str(form, "sectionId", 40),
        name,
        slug,
        description: str(form, "description", 300) || null,
        modelIds: str(form, "modelIds", 400)
          .toLowerCase()
          .split(/[\s,;]+/)
          .filter(Boolean),
        staffOnly: form.get("staffOnly") === "on",
        active: form.get("active") === "on",
        sortOrder: str(form, "sortOrder") && Number.isFinite(sort) ? Math.round(sort) : null,
      },
      actorOf(staff),
    );
  } catch (e) {
    if (e instanceof ForumAdminError)
      redirect(`/admin/forum?erro=${encodeURIComponent(e.message)}`);
    if (typeof e === "object" && e !== null && (e as { code?: string }).code === "23505") {
      redirect("/admin/forum?erro=duplicado");
    }
    throw e;
  }
  redirect("/admin/forum?salvo=1");
}

export async function deleteForumCategoryAction(form: FormData) {
  const staff = await requireStaff("catalog");
  const id = str(form, "id");
  if (!/^[0-9a-f-]{36}$/.test(id)) redirect("/admin/forum");
  try {
    await deleteForumCategory(db(), id, actorOf(staff));
  } catch (e) {
    if (e instanceof ForumAdminError)
      redirect(`/admin/forum?erro=${encodeURIComponent(e.message)}`);
    throw e;
  }
  redirect("/admin/forum?excluida=1");
}
