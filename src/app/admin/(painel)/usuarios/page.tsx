import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader, AdminTable, td, th } from "@/components/admin/bits";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { isAdminEmail, ROLE_LABEL, ROLES } from "@/lib/admin/access";
import { requireStaff } from "@/lib/admin/auth";
import { listPeople } from "@/lib/admin/catalog";
import { formatDate } from "@/lib/content/format";
import { db } from "@/lib/db/client";
import { serverEnv } from "@/lib/env/server";

import { setProfileRoleAction, setRoleAction } from "../catalog-actions";

export const metadata: Metadata = { title: "Pessoas e papéis" };

const ERRORS: Record<string, string> = {
  dados: "Confira o e-mail e o papel.",
  proprio: "Você não pode tirar o seu próprio acesso de administrador.",
  lista:
    "Esse e-mail está na lista ADMIN_EMAILS (variável da Vercel) e é sempre administrador. Para mudar o papel, tire-o de lá antes.",
};

export default function PeoplePage({ searchParams }: PageProps<"/admin/usuarios">) {
  return (
    <>
      <AdminHeader
        title="Pessoas e papéis"
        lead="O papel de cada pessoa: Administrador (tudo), Editor (conteúdo, mídia, catálogo e moderação), Moderador (moderação) ou Usuário (só o site). E-mails da lista ADMIN_EMAILS são sempre administradores."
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
  const staff = await requireStaff("users");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const people = await listPeople(db(), q);
  const adminEmails = serverEnv().ADMIN_EMAILS;
  return (
    <div className="grid gap-8">
      {sp.salvo && <Callout tone="success" title="Papel atualizado." />}
      {typeof sp.erro === "string" && ERRORS[sp.erro] && (
        <Callout tone="error" title={ERRORS[sp.erro]!} />
      )}
      <form
        action={setRoleAction}
        aria-label="Dar acesso por e-mail"
        className="grid gap-3 border-2 border-foreground p-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
      >
        <div className="grid gap-1.5">
          <label htmlFor="email" className="text-sm font-bold">
            E-mail
          </label>
          <Input id="email" name="email" type="email" required />
          <p className="text-sm text-muted-foreground">
            Para quem ainda não tem conta: o papel vale no primeiro login.
          </p>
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
      <form role="search" className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-0 flex-1 gap-1.5">
          <label htmlFor="q" className="text-sm font-bold">
            Buscar pessoa
          </label>
          <Input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Nome, apelido ou e-mail"
          />
        </div>
        <Button type="submit" variant="outline">
          Buscar
        </Button>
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
          {people.map((p) => {
            const fromList = isAdminEmail(p.email, adminEmails);
            const self = p.id === staff.profileId;
            return (
              <tr key={p.id}>
                <td className={td}>
                  <strong>{p.displayName}</strong>{" "}
                  <span className="text-muted-foreground">@{p.handle}</span>
                  {self && <span className="text-muted-foreground"> (você)</span>}
                </td>
                <td className={td}>{p.email ?? "—"}</td>
                <td className={td}>
                  {fromList || self ? (
                    <>
                      {fromList
                        ? ROLE_LABEL.admin
                        : (ROLE_LABEL[p.role as keyof typeof ROLE_LABEL] ?? p.role)}
                      {fromList && (
                        <span className="block text-sm text-muted-foreground">
                          lista ADMIN_EMAILS
                        </span>
                      )}
                    </>
                  ) : (
                    <form action={setProfileRoleAction} className="flex flex-wrap gap-2">
                      <input type="hidden" name="id" value={p.id} />
                      <NativeSelect
                        name="role"
                        defaultValue={p.role}
                        aria-label={`Papel de ${p.displayName}`}
                        className="w-auto"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </option>
                        ))}
                      </NativeSelect>
                      <Button
                        type="submit"
                        variant="outline"
                        aria-label={`Salvar o papel de ${p.displayName}`}
                      >
                        Salvar
                      </Button>
                    </form>
                  )}
                </td>
                <td className={`${td} tabular-nums`}>{formatDate(p.createdAt)}</td>
              </tr>
            );
          })}
          {people.length === 0 && (
            <tr>
              <td className={td} colSpan={4}>
                Ninguém encontrado.
              </td>
            </tr>
          )}
        </tbody>
      </AdminTable>
    </div>
  );
}
