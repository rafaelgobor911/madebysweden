import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { OnboardingForm } from "@/components/account/forms";
import { AccountShell } from "@/components/account/shell";
import { safeNext } from "@/lib/members/rules";
import { currentMember } from "@/lib/members/session";

import { onboardingAction } from "../actions";

export const metadata: Metadata = { title: "Boas-vindas", robots: { index: false } };

export default function WelcomePage(props: PageProps<"/conta/bem-vindo">) {
  return (
    <AccountShell
      title="Boas-vindas ao Made by Sweden"
      lead="Escolha como aparecer no site. Leva um minuto."
    >
      <Suspense fallback={<div className="min-h-64" />}>
        <Welcome {...props} />
      </Suspense>
    </AccountShell>
  );
}

async function Welcome({ searchParams }: PageProps<"/conta/bem-vindo">) {
  const next = safeNext((await searchParams).next);
  const member = await currentMember();
  if (!member) redirect("/entrar");
  if (member.profile?.onboardedAt) redirect(next);
  return (
    <OnboardingForm
      action={onboardingAction}
      next={next}
      defaultName={member.profile?.displayName ?? ""}
    />
  );
}
