import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminHeader, AdminTable, td, th } from "@/components/admin/bits";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db/client";
import { FAMILY_LABEL, type Family } from "@/lib/taxonomy/extra";

export const metadata: Metadata = { title: "Modelos" };

export default function ModelsAdminPage() {
  return (
    <>
      <AdminHeader
        title="Modelos"
        lead="Texto e ficha dos hubs de modelo. Os códigos e as gerações vêm da taxonomia do Buy My Volvo, para os links entre os sites funcionarem."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  await requireStaff("catalog");
  const models = await db()<
    {
      id: string;
      name: string;
      family: Family;
      brazil: boolean;
      has_intro: boolean;
      posts: number;
    }[]
  >`
    select m.id, m.name, m.family, m.brazil, m.intro is not null as has_intro,
      (select count(*)::int from mbs.post_models pm where pm.model_id = m.id) as posts
    from mbs.vehicle_models m where m.parent_id is null order by m.sort_order`;
  return (
    <AdminTable label="Modelos">
      <thead>
        <tr>
          <th className={th}>Modelo</th>
          <th className={th}>Família</th>
          <th className={th}>Texto do hub</th>
          <th className={th}>Posts</th>
        </tr>
      </thead>
      <tbody>
        {models.map((m) => (
          <tr key={m.id}>
            <td className={td}>
              <Link href={`/admin/modelos/${m.id}`} className="font-bold hover:text-primary">
                {m.name}
              </Link>
              {!m.brazil && (
                <span className="ml-2 text-[0.8125rem] text-muted-foreground">
                  não vendido no Brasil
                </span>
              )}
            </td>
            <td className={td}>{FAMILY_LABEL[m.family]}</td>
            <td className={td}>{m.has_intro ? "Escrito" : "Padrão"}</td>
            <td className={`${td} tabular-nums`}>{m.posts}</td>
          </tr>
        ))}
      </tbody>
    </AdminTable>
  );
}
