import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader, AdminTable, td, th } from "@/components/admin/bits";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { ROLE_LABEL, ROLES } from "@/lib/admin/access";
import { requireStaff } from "@/lib/admin/auth";
import { listPeople } from "@/lib/admin/catalog";
import { formatDate } from "@/lib/content/format";
import { db } from "@/lib/db/client";

import { setRoleAction } from "../catalog-actions";

export const metadata: Metadata = { title: "Pessoas e papéis" };

const ERRORS: Record<string, string> = {
  dados: "Confira o e-mail e o papel.",
  proprio: "Você não pode tirar o seu próprio acesso de administrador.",
};

export default function PeoplePage({ searchParams }: PageProps<"/admin/usuarios">) {
  return (
    <>
      <AdminHeader
        title="Pessoas e papéis"
        lead="Quem pode entrar no painel. A pessoa entra com Google ou link no e-mail; o papel vem daqui. E-mails da lista ADMIN_EMAILS são sempre administradores."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <People searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function People({
  searchParams,
}: {
  searchParams: PageProps<"/admin/usuarios">["searchParams"];
}) {
  await requireStaff("users");
  const sp = await searchParams;
  const people = await listPeople(db());
  return (
    <div className="grid gap-8">
      {sp.salvo && <Callout tone="success" title="Papel atualizado." />}
      {typeof sp.erro === "string" && ERRORS[sp.erro] && (
        <Callout tone="error" title={ERRORS[sp.erro]!} />
      )}
      <form
        action={setRoleAction}
        className="grid gap-3 border-2 border-foreground p-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
      >
        <div className="grid gap-1.5">
          <label htmlFor="email" className="text-sm font-bold">
            E-mail
          </label>
          <Input id="email" name="email" type="email" required />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="role" className="text-sm font-bold">
            Papel
          </label>
          <NativeSelect id="role" name="role" defaultValue="editor">
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit">Dar acesso</Button>
      </form>
      <AdminTable label="Pessoas">
        <thead>
          <tr>
            <th className={th}>Nome</th>
            <th className={th}>E-mail</th>
            <th className={th}>Papel</th>
            <th className={th}>Desde</th>
          </tr>
        </thead>
        <tbody>
          {people.map((p) => (
            <tr key={p.id}>
              <td className={td}>
                <strong>{p.displayName}</strong>{" "}
                <span className="text-muted-foreground">@{p.handle}</span>
              </td>
              <td className={td}>{p.email ?? "—"}</td>
              <td className={td}>{ROLE_LABEL[p.role as keyof typeof ROLE_LABEL] ?? p.role}</td>
              <td className={`${td} tabular-nums`}>{formatDate(p.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </AdminTable>
    </div>
  );
}
