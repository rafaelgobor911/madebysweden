"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";
import { FORUM_RATE, HONEYPOT_FIELD } from "@/lib/forum/rules";
import { forumWriter } from "@/lib/forum/session";
import { ForumError } from "@/lib/forum/write";
import { mediaStorage } from "@/lib/media/storage";
import { hashKey, overLimit } from "@/lib/members/rate-limit";
import { partSchema } from "@/lib/parts/rules";
import {
  createListing,
  deleteListing,
  markSold,
  PartError,
  renewListing,
  updateListing,
} from "@/lib/parts/write";

export interface PartFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
}

const UUID = /^[0-9a-f-]{36}$/;
const str = (form: FormData, key: string) => String(form.get(key) ?? "");

async function writer(next: string) {
  const actor = await forumWriter();
  if (!actor) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return actor;
}

function parse(form: FormData) {
  const models = form.getAll("fit_model").map(String);
  const from = form.getAll("fit_from").map(String);
  const to = form.getAll("fit_to").map(String);
  const fits = models
    .map((modelId, i) => ({ modelId, yearFrom: from[i] ?? "", yearTo: to[i] ?? "" }))
    .filter((f) => f.modelId);
  const parsed = partSchema.safeParse({
    title: str(form, "title"),
    categoryId: str(form, "categoryId"),
    condition: str(form, "condition"),
    price: str(form, "price"),
    negotiable: form.get("negotiable") === "on",
    partNumber: str(form, "partNumber"),
    city: str(form, "city"),
    uf: str(form, "uf"),
    whatsapp: str(form, "whatsapp"),
    email: str(form, "email"),
    description: str(form, "description"),
    fits,
  });
  if (parsed.success) return { data: parsed.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return { fieldErrors };
}

function values(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  return out;
}

const failure = (e: unknown, v: Record<string, string>): PartFormState => {
  if (e instanceof PartError || e instanceof ForumError) return { error: e.message, values: v };
  console.error("parts write failed", e);
  return { error: "Não foi possível salvar agora. Tente de novo em instantes.", values: v };
};

/** New ad (listingId null) or an edit. */
export async function savePartAction(
  listingId: string | null,
  _prev: PartFormState,
  form: FormData,
): Promise<PartFormState> {
  const actor = await writer(listingId ? "/conta/anuncios" : "/pecas/anunciar");
  const v = values(form);
  if (str(form, HONEYPOT_FIELD))
    return { error: "Não foi possível enviar. Tente de novo.", values: v };
  const parsed = parse(form);
  if (!parsed.data) return { fieldErrors: parsed.fieldErrors, values: v };
  const photos = form
    .getAll("photo")
    .map(String)
    .filter((id) => UUID.test(id));
  let path: string;
  try {
    if (listingId) {
      path = (await updateListing(db(), mediaStorage(), actor, listingId, parsed.data, photos))
        .path;
    } else {
      const { limit, windowSeconds } = FORUM_RATE.parts;
      const key = `parts:${hashKey(serverEnv().HASH_SALT ?? "mbs", actor.profileId)}`;
      if (await overLimit(db(), key, limit, windowSeconds)) {
        return { error: "Você publicou muitos anúncios hoje. Tente de novo amanhã.", values: v };
      }
      path = (await createListing(db(), actor, parsed.data, photos)).path;
    }
  } catch (e) {
    return failure(e, v);
  }
  redirect(path);
}

/** Sold, renew or delete, from the ad page or "Meus anúncios". */
export async function partStatusAction(form: FormData) {
  const back = str(form, "back") || "/conta/anuncios";
  const actor = await writer(back);
  const id = str(form, "id");
  if (!UUID.test(id)) return;
  const op = str(form, "op");
  try {
    if (op === "sold") await markSold(db(), actor, id);
    else if (op === "renew") await renewListing(db(), actor, id);
    else if (op === "delete") {
      await deleteListing(db(), mediaStorage(), actor, id);
      redirect("/conta/anuncios?ok=excluido");
    }
  } catch (e) {
    if (!(e instanceof PartError)) throw e;
  }
  refresh();
}
