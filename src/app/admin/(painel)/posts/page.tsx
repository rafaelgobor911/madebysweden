import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminTable, td, th } from "@/components/admin/bits";
import { Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { listAdminPosts, STATUS_LABEL } from "@/lib/admin/posts";
import { formatDateTime } from "@/lib/content/format";
import { pathFor, TYPE_LABEL } from "@/lib/content/queries";
import { db } from "@/lib/db/client";

import { createPostAction } from "./actions";

export const metadata: Metadata = { title: "Posts e páginas" };

type SP = PageProps<"/admin/posts">["searchParams"];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function PostsPage({ searchParams }: PageProps<"/admin/posts">) {
  return (
    <>
      <AdminHeader
        title="Posts e páginas"
        lead="Notícias, matérias, guias e páginas institucionais."
      >
        {(["news", "feature", "guide", "page"] as const).map((type) => (
          <form key={type} action={createPostAction}>
            <input type="hidden" name="type" value={type} />
            <Button type="submit" variant={type === "news" ? "default" : "outline"} size="sm">
              Nova{" "}
              {type === "news"
                ? "notícia"
                : type === "feature"
                  ? "matéria"
                  : type === "guide"
                    ? "guia"
                    : "página"}
            </Button>
          </form>
        ))}
      </AdminHeader>
      <Suspense fallback={<div className="min-h-svh" />}>
        <List searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function List({ searchParams }: { searchParams: SP }) {
  await requireStaff("content");
  const sp = await searchParams;
  const filter = { type: one(sp.tipo), status: one(sp.situacao), q: one(sp.q) };
  const posts = await listAdminPosts(db(), filter);
  return (
    <div className="grid gap-6">
      {one(sp.excluido) && <Callout tone="success" title="Rascunho excluído." />}
      <form className="grid gap-3 sm:grid-cols-[1fr_12rem_12rem_auto] sm:items-end" role="search">
        <div className="grid gap-1.5">
          <label htmlFor="q" className="text-sm font-bold">
            Buscar pelo título
          </label>
          <Input id="q" name="q" defaultValue={filter.q} />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="tipo" className="text-sm font-bold">
            Tipo
          </label>
          <NativeSelect id="tipo" name="tipo" defaultValue={filter.type}>
            <option value="">Todos</option>
            {Object.entries(TYPE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="situacao" className="text-sm font-bold">
            Situação
          </label>
          <NativeSelect id="situacao" name="situacao" defaultValue={filter.status}>
            <option value="">Todas</option>
            {Object.entries(STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit" variant="outline">
          Filtrar
        </Button>
      </form>
      <AdminTable label="Lista de posts">
        <thead>
          <tr>
            <th className={th}>Título</th>
            <th className={th}>Tipo</th>
            <th className={th}>Situação</th>
            <th className={th}>Autor</th>
            <th className={th}>Atualizado</th>
          </tr>
        </thead>
        <tbody>
          {posts.map((p) => (
            <tr key={p.id}>
              <td className={td}>
                <Link href={`/admin/posts/${p.id}`} className="font-bold hover:text-primary">
                  {p.title}
                </Link>
                {p.status === "published" && (
                  <a
                    href={pathFor(p)}
                    className="mt-0.5 block text-[0.8125rem] text-muted-foreground hover:text-primary"
                  >
                    {pathFor(p)}
                  </a>
                )}
              </td>
              <td className={td}>{TYPE_LABEL[p.type]}</td>
              <td className={td}>
                {STATUS_LABEL[p.status]}
                {p.status === "scheduled" && p.scheduledFor && (
                  <span className="block text-[0.8125rem] text-muted-foreground">
                    {formatDateTime(p.scheduledFor)}
                  </span>
                )}
              </td>
              <td className={td}>{p.author ?? "—"}</td>
              <td className={`${td} whitespace-nowrap tabular-nums`}>
                {formatDateTime(p.updatedAt)}
              </td>
            </tr>
          ))}
          {posts.length === 0 && (
            <tr>
              <td className={td} colSpan={5}>
                Nada encontrado com esses filtros.
              </td>
            </tr>
          )}
        </tbody>
      </AdminTable>
    </div>
  );
}
