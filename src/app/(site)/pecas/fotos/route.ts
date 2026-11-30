import { NextResponse } from "next/server";

import { db } from "@/lib/db/client";
import { forumViewer } from "@/lib/forum/session";
import { addMemberPhoto, LimitError } from "@/lib/members/garage";
import { MediaError, processImage } from "@/lib/media/process";
import { mediaStorage } from "@/lib/media/storage";
import { mediaUrl } from "@/lib/media/url";
import { PartError, sellerGate } from "@/lib/parts/write";

/**
 * One photo per request for a parts ad, downsized in the browser first and
 * processed like any upload (sizes, no EXIF/GPS). Only members who may sell.
 */
export async function POST(request: Request) {
  const viewer = await forumViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Entre na sua conta para enviar fotos." }, { status: 401 });
  }
  try {
    await sellerGate(db(), viewer);
  } catch (e) {
    if (e instanceof PartError) return NextResponse.json({ error: e.message }, { status: 403 });
    throw e;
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
  try {
    const image = await processImage(Buffer.from(await file.arrayBuffer()));
    const alt = String(form.get("alt") ?? "").slice(0, 200);
    const id = await addMemberPhoto(db(), storage, viewer.profileId, image, { kind: "part", alt });
    const [row] = await db()<{ variants: { w: number; format: string; path: string }[] }[]>`
      select variants from mbs.member_photos where id = ${id}`;
    const small = row?.variants.filter((v) => v.format === "webp").sort((a, b) => a.w - b.w)[0];
    return NextResponse.json({ id, src: small ? mediaUrl(small.path) : null });
  } catch (e) {
    if (e instanceof MediaError || e instanceof LimitError) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    console.error("part photo upload failed", e);
    return NextResponse.json({ error: "Não foi possível salvar a foto agora." }, { status: 500 });
  }
}
