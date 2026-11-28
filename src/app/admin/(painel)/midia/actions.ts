"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { actorOf, requireStaff } from "@/lib/admin/auth";
import { CONTENT_TAG } from "@/lib/content/queries";
import { db } from "@/lib/db/client";
import { updateMedia } from "@/lib/media/library";

const text = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .trim()
    .slice(0, max) || null;

export async function updateMediaAction(form: FormData) {
  const staff = await requireStaff("media");
  const id = String(form.get("id"));
  const sourceUrl = text(form.get("sourceUrl"), 500);
  if (sourceUrl && !/^https?:\/\/\S+$/.test(sourceUrl)) redirect(`/admin/midia?erro=fonte#m-${id}`);
  await updateMedia(
    db(),
    id,
    {
      alt: text(form.get("alt"), 300) ?? "",
      caption: text(form.get("caption"), 300),
      credit: text(form.get("credit"), 200),
      sourceUrl,
    },
    actorOf(staff),
  );
  updateTag(CONTENT_TAG);
  redirect(`/admin/midia?salvo=1#m-${id}`);
}
