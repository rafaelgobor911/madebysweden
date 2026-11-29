import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NewPasswordForm } from "@/components/account/forms";
import { AccountShell } from "@/components/account/shell";
import { currentMember } from "@/lib/members/session";

import { newPasswordAction } from "../actions";

export const metadata: Metadata = { title: "Nova senha", robots: { index: false } };

export default function NewPasswordPage() {
  return (
    <AccountShell title="Nova senha">
      <Suspense fallback={<div className="min-h-64" />}>
        <NewPassword />
      </Suspense>
    </AccountShell>
  );
}

async function NewPassword() {
  if (!(await currentMember())) redirect("/entrar?erro=link");
  return <NewPasswordForm action={newPasswordAction} />;
}
