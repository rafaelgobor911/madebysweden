import { Suspense } from "react";

import { AdminNav } from "@/components/admin/nav";
import { requireStaff } from "@/lib/admin/auth";
import { site } from "@/lib/site";

import { signOut } from "../auth-actions";

/** Signed-in area. Every page and Server Action also calls requireStaff itself. */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <PanelShell>{children}</PanelShell>
    </Suspense>
  );
}

async function PanelShell({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  return (
    <div className="grid min-h-svh grid-cols-[minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)]">
      <AdminNav role={staff.role} name={staff.name} signOut={signOut} />
      <div className="flex min-w-0 flex-col">
        <main id="conteudo" className="flex-1 px-4 py-8 sm:px-8">
          {children}
        </main>
        <footer className="border-t border-border px-4 py-4 text-[0.8125rem] text-muted-foreground sm:px-8">
          {site.independenceNotice}
        </footer>
      </div>
    </div>
  );
}
