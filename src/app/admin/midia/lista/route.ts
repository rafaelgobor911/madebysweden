import { type NextRequest, NextResponse } from "next/server";

import { canAccess } from "@/lib/admin/access";
import { currentStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db/client";
import { listMedia } from "@/lib/media/library";
import { mediaUrl } from "@/lib/media/url";

/** Recent images for the editor's picker. */
export async function GET(request: NextRequest) {
  const staff = await currentStaff();
  if (!staff || !canAccess(staff.role, "media"))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const items = await listMedia(db(), request.nextUrl.searchParams.get("q") ?? "", 60);
  return NextResponse.json({
    items: items.map((m) => {
      const preview = m.variants.find((v) => v.format === "webp" && v.w <= 480) ?? m.variants[0];
      return { media: m, preview: preview ? mediaUrl(preview.path) : null };
    }),
  });
}
