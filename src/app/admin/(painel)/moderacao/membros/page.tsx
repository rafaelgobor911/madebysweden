import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { ModerationTabs } from "@/components/admin/moderation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { formatDate } from "@/lib/content/format";
import { db } from "@/lib/db/client";
import { levelFor } from "@/lib/forum/levels";
import { searchMembers } from "@/lib/forum/moderation";

export const metadata: Metadata = { title: "Membros | Moderação" };

export default function MembersPage({ searchParams }: PageProps<"/admin/moderacao/membros">) {
  return (
    <>
      <AdminHeader
        title="Membros"
        lead="Busque um membro para ver o histórico e aplicar sanções."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <Members searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Members({
  searchParams,
}: {
  searchParams: PageProps<"/admin/moderacao/membros">["searchParams"];
}) {
  await requireStaff("moderation");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const members = await searchMembers(db(), q);
  return (
    <>
      <ModerationTabs current="/admin/moderacao/membros" ok={sp.ok} erro={sp.erro} />
      <form role="search" className="mb-6 flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <label htmlFor="q" className="text-sm font-bold">
            Apelido ou nome
          </label>
          <Input id="q" name="q" defaultValue={q} className="w-72 max-w-full" />
        </div>
        <Button type="submit" variant="outline">
          Buscar
        </Button>
      </form>
      {members.length === 0 ? (
        <p className="text-muted-foreground">Nenhum membro encontrado.</p>
      ) : (
        <ul>
          {members.map((m) => (
            <li
              key={m.handle}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border py-3"
            >
              <Link
                href={`/admin/moderacao/membros/${m.handle}`}
                className="font-bold underline underline-offset-4"
              >
                {m.handle}
              </Link>
              <span>{m.display_name}</span>
              <span className="text-meta text-muted-foreground">
                {levelFor(m.reputation).name} · {m.reputation} pts · desde{" "}
                {formatDate(m.created_at)}
              </span>
              {m.sanctioned && (
                <span className="text-meta font-bold text-destructive">Suspenso ou banido</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
