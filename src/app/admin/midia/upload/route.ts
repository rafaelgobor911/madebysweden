import { NextResponse } from "next/server";

import { actorOf, currentStaff } from "@/lib/admin/auth";
import { canAccess } from "@/lib/admin/access";
import { db } from "@/lib/db/client";
import { createMedia } from "@/lib/media/library";
import { MediaError, processImage } from "@/lib/media/process";
import { mediaStorage } from "@/lib/media/storage";
import { mediaUrl } from "@/lib/media/url";
import { isKeyRefusal, recordCaught } from "@/lib/monitoring/errors";

const text = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .trim()
    .slice(0, max) || null;

/**
 * One image per request (the browser downsizes it first, so each request stays
 * under the hosting limit). Returns the new media, ready for the editor.
 */
export async function POST(request: Request) {
  const staff = await currentStaff();
  if (!staff || !canAccess(staff.role, "media"))
    return NextResponse.json({ error: "Entre no painel para enviar imagens." }, { status: 401 });
  const storage = mediaStorage();
  if (!storage)
    return NextResponse.json(
      { error: "O armazenamento de imagens não está configurado." },
      { status: 503 },
    );

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File))
    return NextResponse.json({ error: "Escolha uma imagem." }, { status: 400 });
  const sourceUrl = text(form.get("sourceUrl"), 500);
  if (sourceUrl && !/^https?:\/\/\S+$/.test(sourceUrl)) {
    return NextResponse.json(
      { error: "O link da fonte precisa começar com https://" },
      { status: 400 },
    );
  }

  try {
    const image = await processImage(Buffer.from(await file.arrayBuffer()));
    const media = await createMedia(db(), storage.put, image, {
      alt: text(form.get("alt"), 300) ?? "",
      caption: text(form.get("caption"), 300),
      credit: text(form.get("credit"), 200),
      sourceUrl,
      uploadedBy: staff.profileId,
      actor: actorOf(staff),
    });
    const preview =
      media.variants.find((v) => v.format === "webp" && v.w <= 960) ?? media.variants[0];
    return NextResponse.json({ media, preview: preview ? mediaUrl(preview.path) : null });
  } catch (e) {
    if (e instanceof MediaError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("media upload failed", e);
    await recordCaught(db(), e, "/admin/midia/upload");
    // only the team reaches this route: the plain reason helps more than a generic error
    const error = isKeyRefusal(e)
      ? "O Supabase recusou a chave secreta (SUPABASE_SERVICE_ROLE_KEY) da Vercel. Use a chave sb_secret_ do projeto e publique de novo."
      : "Não foi possível salvar a imagem agora. O motivo ficou registrado em Erros, no painel.";
    return NextResponse.json({ error }, { status: 500 });
  }
}
