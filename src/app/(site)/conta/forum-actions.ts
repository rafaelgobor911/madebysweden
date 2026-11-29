"use server";

import { refresh } from "next/cache";

import { db } from "@/lib/db/client";
import { markRead } from "@/lib/forum/notifications";
import { requireMember } from "@/lib/members/session";

export async function markAllReadAction() {
  const { profile } = await requireMember("/conta/notificacoes");
  await markRead(db(), profile.id, "all");
  refresh();
}
