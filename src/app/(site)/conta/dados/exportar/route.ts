import { NextResponse } from "next/server";

import { db } from "@/lib/db/client";
import { exportMemberData } from "@/lib/members/privacy";
import { currentMember } from "@/lib/members/session";

/** "Baixar meus dados": everything the MBS keeps about the member, as JSON (LGPD). */
export async function GET() {
  const member = await currentMember();
  if (!member?.profile) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const data = await exportMemberData(db(), member.profile.id, member.user.email);
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="madebysweden-meus-dados-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
