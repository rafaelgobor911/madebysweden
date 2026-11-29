import { NextResponse } from "next/server";

import { db } from "@/lib/db/client";
import { addMemberPhoto, LimitError } from "@/lib/members/garage";
import { currentMember } from "@/lib/members/session";
import { MediaError, processImage } from "@/lib/media/process";
import { mediaStorage } from "@/lib/media/storage";

/**
 * One photo per request (avatar or garage), downsized in the browser first.
 * Processed like any upload: sizes, no EXIF/GPS (rule 6).
 */
export async function POST(request: Request) {
  const member = await currentMember();
  if (!member?.profile?.onboardedAt) {
    return NextResponse.json({ error: "Entre na sua conta para enviar fotos." }, { status: 401 });
  }
  const storage = mediaStorage();
  if (!storage) {
    return NextResponse.json(
      { error: "O envio de fotos não está disponível agora." },
      { status: 503 },
    );
  }
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File))
    return NextResponse.json({ error: "Escolha uma foto." }, { status: 400 });
  const kind = form.get("kind") === "avatar" ? "avatar" : "garage";
  const vehicleId = String(form.get("vehicleId") ?? "");
  if (kind === "garage" && !/^[0-9a-f-]{36}$/.test(vehicleId)) {
    return NextResponse.json({ error: "Carro inválido." }, { status: 400 });
  }
  try {
    const image = await processImage(Buffer.from(await file.arrayBuffer()));
    await addMemberPhoto(
      db(),
      storage,
      member.profile.id,
      image,
      kind === "avatar"
        ? { kind: "avatar" }
        : { kind: "garage", vehicleId, alt: String(form.get("alt") ?? "").slice(0, 200) },
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof MediaError || e instanceof LimitError) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    console.error("member photo upload failed", e);
    return NextResponse.json({ error: "Não foi possível salvar a foto agora." }, { status: 500 });
  }
}
