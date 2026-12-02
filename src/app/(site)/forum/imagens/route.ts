import { NextResponse } from "next/server";

import { db } from "@/lib/db/client";
import { addMemberPhoto, LimitError } from "@/lib/members/garage";
import { currentMember } from "@/lib/members/session";
import { MediaError, processImage } from "@/lib/media/process";
import { mediaStorage } from "@/lib/media/storage";
import { mediaUrl } from "@/lib/media/url";
import { recordCaught } from "@/lib/monitoring/errors";

/**
 * One image per request for a topic or reply, downsized in the browser first.
 * Processed like any upload: sizes, no EXIF/GPS (rule 6); limited per member
 * per day (FORUM_PHOTOS_PER_DAY).
 */
export async function POST(request: Request) {
  const member = await currentMember();
  if (!member?.profile?.onboardedAt) {
    return NextResponse.json({ error: "Entre na sua conta para enviar imagens." }, { status: 401 });
  }
  const storage = mediaStorage();
  if (!storage) {
    return NextResponse.json(
      { error: "O envio de imagens não está disponível agora." },
      { status: 503 },
    );
  }
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File))
    return NextResponse.json({ error: "Escolha uma imagem." }, { status: 400 });
  try {
    const image = await processImage(Buffer.from(await file.arrayBuffer()));
    const alt = String(form.get("alt") ?? "").slice(0, 200);
    const id = await addMemberPhoto(db(), storage, member.profile.id, image, {
      kind: "forum",
      alt,
    });
    const preview =
      image.variants.find((v) => v.format === "webp" && v.w <= 960) ?? image.variants[0];
    const [row] = await db()<{ variants: { w: number; format: string; path: string }[] }[]>`
      select variants from mbs.member_photos where id = ${id}`;
    const path = row?.variants.find(
      (v) => v.w === preview?.w && v.format === preview?.format,
    )?.path;
    return NextResponse.json({
      id,
      src: path ? mediaUrl(path) : null,
      width: image.width,
      height: image.height,
    });
  } catch (e) {
    if (e instanceof MediaError || e instanceof LimitError) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    console.error("forum image upload failed", e);
    await recordCaught(db(), e, "/forum/imagens");
    return NextResponse.json({ error: "Não foi possível salvar a imagem agora." }, { status: 500 });
  }
}
