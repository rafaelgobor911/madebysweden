"use server";

import { redirect } from "next/navigation";

import { actorOf, requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db/client";
import { clearErrors } from "@/lib/monitoring/errors";

/** Removes errors that were dealt with (one, or all of them). */
export async function clearErrorsAction(form: FormData) {
  const staff = await requireStaff("settings");
  const which = String(form.get("fingerprint") ?? "");
  const target = which === "all" ? "all" : /^[0-9a-f]{32}$/.test(which) ? [which] : [];
  await clearErrors(db(), target);
  await db()`insert into mbs.audit_log (actor, action, entity, entity_id)
             values (${actorOf(staff)}, 'errors.clear', 'error_events', ${which || null})`;
  redirect("/admin/erros?ok=1");
}
