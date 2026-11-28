import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Avatar, Label, Photo } from "@/components/mbs/bits";
import { Section, Wrap } from "@/components/mbs/layout";
import { profile } from "@/lib/sample/community";

export function generateStaticParams() {
  return [{ apelido: profile.handle }];
}

export async function generateMetadata({ params }: PageProps<"/u/[apelido]">): Promise<Metadata> {
  return decodeURIComponent((await params).apelido) === profile.handle
    ? { title: profile.name }
    : {};
}

/** Public profile with the member's garage. */
export default async function ProfilePage({ params }: PageProps<"/u/[apelido]">) {
  if (decodeURIComponent((await params).apelido) !== profile.handle) notFound();
  const primary = profile.garage.find((c) => c.primary);
  return (
    <>
      <Wrap as="header" className="grid gap-6 pt-10 pb-8 md:grid-cols-[auto_1fr] md:items-center">
        <Avatar name={profile.name} size="lg" />
        <div className="grid gap-2">
          <h1 className="text-headline">{profile.name}</h1>
          <p className="text-meta text-muted-foreground">
            @{profile.handle} · {profile.city} · membro desde {profile.joined}
          </p>
          {primary && (
            <p className="font-bold">
              {primary.model} {primary.version} {primary.year}
            </p>
          )}
        </div>
      </Wrap>

      <Wrap className="grid gap-8 pb-10 md:grid-cols-[2fr_1fr]">
        <p className="max-w-[38rem] text-lead">{profile.bio}</p>
        <dl className="grid grid-cols-2 gap-4 border-2 border-foreground p-5">
          <div>
            <dt className="text-label font-bold text-muted-foreground uppercase">Reputação</dt>
            <dd className="text-[1.75rem] font-extrabold tabular-nums">{profile.reputation}</dd>
          </div>
          <div>
            <dt className="text-label font-bold text-muted-foreground uppercase">Soluções</dt>
            <dd className="text-[1.75rem] font-extrabold tabular-nums">{profile.solutions}</dd>
          </div>
        </dl>
      </Wrap>

      <Section labelledBy="h-garagem">
        <h2 id="h-garagem" className="text-title">
          Garagem
        </h2>
        <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {profile.garage.map((car) => (
            <li key={car.model + car.year} className="grid content-start gap-2">
              <Photo name={car.model} ratio="4/3" size="md" />
              <Label>
                {car.status === "tenho" ? (car.primary ? "Tenho · principal" : "Tenho") : "Já tive"}
              </Label>
              <h3 className="text-heading">
                Volvo {car.model} {car.version}
              </h3>
              <p className="text-meta text-muted-foreground">
                {car.year} · {car.color}
                {car.km ? ` · ${car.km}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section labelledBy="h-atividade">
        <h2 id="h-atividade" className="text-title">
          Atividade recente
        </h2>
        <ul>
          {profile.recent.map((r) => (
            <li key={r.title} className="grid gap-1 border-t border-border py-4">
              <p className="text-label font-bold text-muted-foreground uppercase">
                {r.kind} · {r.when}
              </p>
              <Link href={r.href} className="text-heading hover:text-primary">
                {r.title}
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
