import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ProfileForm, PhotoUploader } from "@/components/account/member-forms";
import { MemberImage } from "@/components/account/photo";
import { AccountShell } from "@/components/account/shell";
import { Avatar, Callout } from "@/components/mbs/bits";
import { Button } from "@/components/ui/button";
import { UFS } from "@/lib/members/garage";
import { getPublicProfile } from "@/lib/members/public";
import { requireMember } from "@/lib/members/session";

import { removeAvatarAction, saveProfileAction } from "../member-actions";

export const metadata: Metadata = { title: "Editar perfil", robots: { index: false } };

export default function EditProfilePage(props: PageProps<"/conta/perfil">) {
  return (
    <AccountShell title="Editar perfil">
      <Suspense fallback={<div className="min-h-96" />}>
        <EditProfile {...props} />
      </Suspense>
    </AccountShell>
  );
}

async function EditProfile({ searchParams }: PageProps<"/conta/perfil">) {
  const { profile } = await requireMember("/conta/perfil");
  const sp = await searchParams;
  const pub = await getPublicProfile(profile.handle);
  return (
    <div className="grid gap-10">
      {sp.ok === "foto-removida" && <Callout tone="success" title="Foto removida." />}
      <section aria-labelledby="h-foto" className="grid gap-4">
        <h2 id="h-foto" className="text-heading">
          Foto
        </h2>
        <div className="flex flex-wrap items-center gap-5">
          {pub?.avatar ? (
            <MemberImage
              photo={pub.avatar}
              alt={`Foto de ${profile.displayName}`}
              sizes="80px"
              className="size-20 rounded-full object-cover"
            />
          ) : (
            <Avatar name={profile.displayName} size="lg" />
          )}
          <div className="grid gap-3">
            <PhotoUploader kind="avatar" label={pub?.avatar ? "Trocar foto" : "Enviar foto"} />
            {pub?.avatar && (
              <form action={removeAvatarAction}>
                <Button type="submit" variant="ghost" size="sm">
                  Remover foto
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>
      <section aria-labelledby="h-dados" className="grid gap-4">
        <h2 id="h-dados" className="text-heading">
          Dados do perfil
        </h2>
        <ProfileForm
          action={saveProfileAction}
          ufs={UFS}
          initial={{
            name: profile.displayName,
            handle: profile.handle,
            city: profile.city ?? "",
            uf: profile.uf ?? "",
            bio: profile.bio ?? "",
          }}
        />
      </section>
      <p>
        <Link href="/conta" className="underline underline-offset-4">
          Voltar para minha conta
        </Link>
      </p>
    </div>
  );
}
