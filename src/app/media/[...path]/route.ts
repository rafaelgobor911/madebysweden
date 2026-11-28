import { readFile } from "node:fs/promises";
import path from "node:path";

import { LOCAL_MEDIA_DIR, localMediaAllowed, SAFE_MEDIA_PATH } from "@/lib/media/storage";

/** Local images (development, tests, CI). Never in production, where Supabase Storage serves them. */
export async function GET(_request: Request, { params }: RouteContext<"/media/[...path]">) {
  const objectPath = (await params).path.join("/");
  if (!localMediaAllowed() || !SAFE_MEDIA_PATH.test(objectPath))
    return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(path.join(LOCAL_MEDIA_DIR, objectPath));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": objectPath.endsWith(".avif") ? "image/avif" : "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
