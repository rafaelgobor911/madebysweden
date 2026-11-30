import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { MemberImage } from "@/components/account/photo";
import { Avatar, Label, Photo } from "@/components/mbs/bits";
import { Section, Wrap } from "@/components/mbs/layout";
import { formatRelative } from "@/lib/content/format";
import { levelFor, nextLevel } from "@/lib/forum/levels";
import { memberActivity } from "@/lib/forum/queries";
import { vehicleLabel } from "@/lib/members/garage";
import { getPublicProfile } from "@/lib/members/public";
import { currentMember } from "@/lib/members/session";
import { alternatesFor } from "@/lib/seo/metadata";

const monthYear = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", {
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(d);

export async function generateMetadata({ params }: PageProps<"/u/[apelido]">): Promise<Metadata> {
  const profile = await getPublicProfile(decodeURIComponent((await params).apelido));
  return profile
    ? { title: profile.displayName, alternates: alternatesFor(`/u/${profile.handle}`) }
    : {};
}

export default function ProfilePage(props: PageProps<"/u/[apelido]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Profile {...props} />
    </Suspense>
  );
}

/** Public profile with the member's garage. */
async function Profile({ params }: PageProps<"/u/[apelido]">) {
  const profile = await getPublicProfile(decodeURIComponent((await params).apelido));
  if (!profile) notFound();
  const [viewer, activity] = await Promise.all([currentMember(), memberActivity(profile.id, 10)]);
  const own = viewer?.profile?.id === profile.id;
  const level = levelFor(profile.reputation);
  const next = nextLevel(profile.reputation);
  const primary = profile.garage.find((c) => c.isPrimary);
  const place = [profile.city, profile.uf].filter(Boolean).join("/");
  return (
    <>
      <Wrap as="header" className="grid gap-6 pt-10 pb-8 md:grid-cols-[auto_1fr] md:items-center">
        {profile.avatar ? (
          <MemberImage
            photo={profile.avatar}
            alt=""
            sizes="80px"
            className="size-20 rounded-full object-cover"
          />
        ) : (
          <Avatar name={profile.displayName} size="lg" />
        )}
        <div className="grid gap-2">
          <h1 className="text-headline">{profile.displayName}</h1>
          <p className="text-meta text-muted-foreground">
            @{profile.handle}
            {place ? ` · ${place}` : ""} · membro desde {monthYear(profile.createdAt)}
          </p>
          {primary && <p className="font-bold">Volvo {vehicleLabel(primary)}</p>}
          <p className="text-meta">
            <span className="font-bold">{level.name}</span>
            <span className="text-muted-foreground">
              {" "}
              · {profile.reputation.toLocaleString("pt-BR")}{" "}
              {profile.reputation === 1 ? "ponto" : "pontos"} na comunidade
            </span>
            {own && next && (
              <span className="text-muted-foreground">
                {" "}
                · faltam {next.min - profile.reputation} para {next.name}
              </span>
            )}
          </p>
          {own && (
            <p className="flex flex-wrap gap-4 text-meta">
              <Link href="/conta/perfil" className="underline underline-offset-4">
                Editar perfil
              </Link>
              <Link href="/conta/garagem" className="underline underline-offset-4">
                Editar garagem
              </Link>
            </p>
          )}
          {viewer?.profile?.onboardedAt && !own && (
            <p className="text-meta">
              <Link
                href={`/forum/denunciar?tipo=profile&id=${profile.id}&volta=${encodeURIComponent(`/u/${profile.handle}`)}`}
                rel="nofollow"
                className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                Denunciar perfil
              </Link>
            </p>
          )}
        </div>
      </Wrap>

      {profile.bio && (
        <Wrap className="pb-10">
          <p className="max-w-[38rem] text-lead whitespace-pre-line">{profile.bio}</p>
        </Wrap>
      )}

      <Section labelledBy="h-garagem">
        <h2 id="h-garagem" className="text-title">
          Garagem
        </h2>
        {profile.garage.length === 0 ? (
          <p className="text-muted-foreground">
            {own ? (
              <>
                Sua garagem está vazia.{" "}
                <Link href="/conta/garagem" className="font-bold underline underline-offset-4">
                  Adicione o seu Volvo
                </Link>
                .
              </>
            ) : (
              "Ainda sem carros na garagem."
            )}
          </p>
        ) : (
          <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {profile.garage.map((car) => {
              const label = `Volvo ${vehicleLabel(car)}`;
              return (
                <li key={car.id} className="grid content-start gap-2">
                  {car.photos[0] ? (
                    <MemberImage
                      photo={car.photos[0]}
                      alt={label}
                      className="aspect-[4/3] w-full bg-granite object-cover"
                    />
                  ) : (
                    <Photo name={car.modelName} ratio="4/3" size="md" />
                  )}
                  <Label>
                    {car.ownership === "own"
                      ? car.isPrimary
                        ? "Tenho · principal"
                        : "Tenho"
                      : "Já tive"}
                  </Label>
                  <h3 className="text-heading">{label}</h3>
                  <p className="text-meta text-muted-foreground">
                    {[
                      car.generationName,
                      car.color,
                      car.km != null ? `${car.km.toLocaleString("pt-BR")} km` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {car.photos.length > 1 && (
                    <p className="text-meta text-muted-foreground">{car.photos.length} fotos</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section labelledBy="h-forum">
        <h2 id="h-forum" className="text-title">
          No fórum
        </h2>
        {activity.length === 0 ? (
          <p className="text-muted-foreground">
            {own ? "Você ainda não participou do fórum." : "Ainda não participou do fórum."}
          </p>
        ) : (
          <ul>
            {activity.map((a, i) => (
              <li
                key={`${a.path}-${i}`}
                className="grid gap-1 border-t border-border py-3 sm:grid-cols-[1fr_auto] sm:gap-4"
              >
                <p>
                  <span className="text-muted-foreground">
                    {a.kind === "topic" ? "Abriu " : "Respondeu em "}
                  </span>
                  <Link href={a.path} className="font-bold hover:text-primary">
                    {a.title}
                  </Link>
                </p>
                <p className="text-meta text-muted-foreground">{formatRelative(a.at)}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
