"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/lib/db/client";
import {
  deleteVehicle,
  LimitError,
  removeMemberPhoto,
  saveVehicle,
  UFS,
  updateProfile,
} from "@/lib/members/garage";
import { fieldErrors, handleSchema, nameSchema } from "@/lib/members/rules";
import { requireMember } from "@/lib/members/session";
import { mediaStorage } from "@/lib/media/storage";

import type { AccountFormState } from "./actions";

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

const profileSchema = z.object({
  name: nameSchema,
  handle: handleSchema,
  city: optional(80),
  uf: z
    .enum(UFS)
    .or(z.literal(""))
    .transform((v) => v || null),
  bio: optional(500),
});

export async function saveProfileAction(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const { profile } = await requireMember("/conta/perfil");
  const values = {
    name: text(form, "name"),
    handle: text(form, "handle"),
    city: text(form, "city"),
    uf: text(form, "uf"),
    bio: text(form, "bio"),
  };
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  const result = await updateProfile(db(), profile.id, parsed.data);
  if (result === "handle-taken") {
    return { errors: { handle: "Esse apelido já está em uso. Escolha outro." }, values };
  }
  revalidatePath(`/u/${parsed.data.handle}`);
  redirect("/conta?ok=perfil");
}

export async function removeAvatarAction() {
  const { profile } = await requireMember("/conta/perfil");
  if (profile.avatarPhotoId) {
    await removeMemberPhoto(db(), mediaStorage(), profile.id, profile.avatarPhotoId);
  }
  redirect("/conta/perfil?ok=foto-removida");
}

const year = new Date().getFullYear();
const vehicleSchema = z.object({
  modelId: z.string().regex(/^[a-z0-9-]+$/, "Escolha o modelo."),
  year: z.coerce
    .number({ message: "Escreva o ano." })
    .int("Escreva o ano com 4 dígitos.")
    .min(1927, "Ano a partir de 1927.")
    .max(year + 1, `Ano até ${year + 1}.`),
  version: optional(60),
  color: optional(40),
  km: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || v <= 2_000_000, "Quilometragem até 2.000.000 km."),
  ownership: z.enum(["own", "owned"]).catch("own"),
  isPrimary: z.boolean(),
});

export async function saveVehicleAction(
  _prev: AccountFormState,
  form: FormData,
): Promise<AccountFormState> {
  const { profile } = await requireMember("/conta/garagem");
  const values = {
    modelId: text(form, "modelId"),
    year: text(form, "year"),
    version: text(form, "version"),
    color: text(form, "color"),
    km: text(form, "km"),
    ownership: text(form, "ownership"),
  };
  const parsed = vehicleSchema.safeParse({ ...values, isPrimary: form.get("isPrimary") === "on" });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  const id = text(form, "id");
  const [model] = await db()`select 1 from mbs.vehicle_models where id = ${parsed.data.modelId}`;
  if (!model) return { errors: { modelId: "Escolha o modelo." }, values };
  try {
    await saveVehicle(db(), profile.id, /^[0-9a-f-]{36}$/.test(id) ? id : null, parsed.data);
  } catch (e) {
    if (e instanceof LimitError) return { message: e.message, values };
    throw e;
  }
  revalidatePath(`/u/${profile.handle}`);
  redirect(`/conta/garagem?ok=${id ? "salvo" : "adicionado"}`);
}

export async function deleteVehicleAction(form: FormData) {
  const { profile } = await requireMember("/conta/garagem");
  const id = text(form, "id");
  if (/^[0-9a-f-]{36}$/.test(id)) await deleteVehicle(db(), mediaStorage(), profile.id, id);
  revalidatePath(`/u/${profile.handle}`);
  redirect("/conta/garagem?ok=excluido");
}

export async function removePhotoAction(form: FormData) {
  const { profile } = await requireMember("/conta/garagem");
  const id = text(form, "id");
  if (/^[0-9a-f-]{36}$/.test(id)) await removeMemberPhoto(db(), mediaStorage(), profile.id, id);
  redirect("/conta/garagem?ok=foto-removida");
}
