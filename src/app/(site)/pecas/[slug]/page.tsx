import type { Metadata } from "next";
import { Mail, MessageCircle } from "lucide-react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";

import { MemberImage } from "@/components/account/photo";
import { JsonLd } from "@/components/json-ld";
import { ReportLink } from "@/components/forum/post-tools";
import { SubmitButton } from "@/components/forum/submit";
import { Avatar, Breadcrumbs, Callout, GarageBadge, Label, Photo } from "@/components/mbs/bits";
import { Section, Wrap } from "@/components/mbs/layout";
import { asMedia, PartCard } from "@/components/mbs/market";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/content/format";
import { db } from "@/lib/db/client";
import { isForumStaff } from "@/lib/forum/rules";
import { forumViewer } from "@/lib/forum/session";
import { getPart, listParts } from "@/lib/parts/queries";
import {
  CONDITIONS,
  fitLabel,
  formatPhone,
  formatPrice,
  partNumber,
  STATUS_LABEL,
  whatsappLink,
} from "@/lib/parts/rules";
import { countPartView, listingContact } from "@/lib/parts/write";
import { breadcrumbJsonLd, partJsonLd } from "@/lib/seo/json-ld";

import { partStatusAction } from "../actions";
import { alternatesFor } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: PageProps<"/pecas/[slug]">): Promise<Metadata> {
  const number = partNumber((await params).slug);
  const part = number ? await getPart(number) : null;
  if (!part) return {};
  return {
    title: `${part.title} | Peças`,
    description: `${CONDITIONS[part.condition]} · ${formatPrice(part.priceCents)} · ${part.city}/${part.uf}. Serve em ${part.fits.map(fitLabel).join(", ")}.`,
    alternates: alternatesFor(part.path),
  };
}

export default function PartPage(props: PageProps<"/pecas/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Part {...props} />
    </Suspense>
  );
}

function StatusOp({
  id,
  op,
  label,
  confirm,
  back,
}: {
  id: string;
  op: string;
  label: string;
  confirm?: string;
  back: string;
}) {
  return (
    <form action={partStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="back" value={back} />
      <SubmitButton
        variant={op === "delete" ? "destructive" : "outline"}
        confirm={confirm}
        pendingLabel="Salvando…"
      >
        {label}
      </SubmitButton>
    </form>
  );
}

async function Part({ params, searchParams }: PageProps<"/pecas/[slug]">) {
  const { slug } = await params;
  const number = partNumber(slug);
  const viewer = await forumViewer();
  const staff = viewer ? isForumStaff(viewer.role) : false;
  const part = number
    ? await getPart(number, viewer ? { profileId: viewer.profileId, staff } : undefined)
    : null;
  if (!part) notFound();
  if (decodeURIComponent(slug) !== part.path.slice("/pecas/".length)) permanentRedirect(part.path);
  const sp = await searchParams;
  const mine = viewer?.profileId === part.seller.id;
  const active = part.status === "active";
  const [contact, others] = await Promise.all([
    viewer && active ? listingContact(db(), part.id) : null,
    listParts({ sellerId: part.seller.id, excludeId: part.id, pageSize: 4 }),
  ]);
  after(() => countPartView(db(), part.id));
  const plate = part.fits[0]?.name ?? "Peça";
  const [cover, ...more] = part.photos;
  const crumbs = [
    { label: "Peças e acessórios", href: "/pecas" },
    { label: part.category.name, href: `/pecas?categoria=${part.category.id}` },
    { label: part.title },
  ];
  const isPublic = active || part.status === "sold";

  return (
    <>
      {isPublic && <JsonLd data={partJsonLd(part)} />}
      {isPublic && <JsonLd data={breadcrumbJsonLd(crumbs)} />}
      <Wrap className="grid gap-4 pt-8">
        <Breadcrumbs items={crumbs} />
        {sp.denuncia === "enviada" && (
          <Callout tone="success" title="Denúncia enviada. Obrigado!">
            A equipe vai olhar.
          </Callout>
        )}
        {part.status === "pending" && (
          <Callout tone="warning" title="Aguardando a equipe">
            O anúncio tem um termo que a equipe confere antes de ele ir ao ar.
          </Callout>
        )}
        {part.status === "removed" && (
          <Callout tone="error" title="Anúncio removido pela equipe">
            Ele não aparece para mais ninguém.
          </Callout>
        )}
        {part.status === "expired" && (
          <Callout tone="warning" title="Anúncio expirado">
            {mine ? "Renove para ele voltar ao ar." : "Este anúncio não está mais no ar."}
          </Callout>
        )}
      </Wrap>
      <Wrap className="grid gap-10 py-6 lg:grid-cols-[7fr_5fr] lg:gap-14">
        <div className="grid content-start gap-3">
          <Photo
            name={plate}
            media={cover ? asMedia(cover) : null}
            ratio="4/3"
            size="lg"
            priority
            sizes="(min-width: 1024px) 40rem, 100vw"
          />
          {more.length > 0 && (
            <ul className="grid grid-cols-4 gap-3" aria-label="Mais fotos do anúncio">
              {more.map((ph) => (
                <li key={ph.id}>
                  <Photo name={plate} media={asMedia(ph)} ratio="1/1" size="sm" sizes="10rem" />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid content-start gap-6">
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2 text-meta">
              <span
                className={active ? "font-bold text-primary" : "font-bold text-muted-foreground"}
              >
                {STATUS_LABEL[part.status]}
              </span>
              {active && (
                <span className="text-muted-foreground">
                  · no ar até {formatDate(part.expiresAt)}
                </span>
              )}
              {part.status === "sold" && part.soldAt && (
                <span className="text-muted-foreground">em {formatDate(part.soldAt)}</span>
              )}
            </div>
            <Label>
              {part.category.name} · {CONDITIONS[part.condition]}
            </Label>
            <h1 className="text-[clamp(1.75rem,1.4rem+1.6vw,2.5rem)] leading-[1.08] font-extrabold tracking-[-0.035em]">
              {part.title}
            </h1>
            <p className="text-[2rem] font-extrabold tracking-[-0.03em]">
              {formatPrice(part.priceCents)}
            </p>
          </div>

          <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-3 border-y-2 border-foreground py-4">
            <dt className="text-muted-foreground">Serve em</dt>
            <dd className="font-bold">{part.fits.map(fitLabel).join(", ")}</dd>
            <dt className="text-muted-foreground">Estado</dt>
            <dd className="font-bold">{CONDITIONS[part.condition]}</dd>
            <dt className="text-muted-foreground">Part number</dt>
            <dd className="font-bold">{part.partNumber ?? "Não informado"}</dd>
            <dt className="text-muted-foreground">Local</dt>
            <dd className="font-bold">
              {part.city}/{part.uf}
            </dd>
            <dt className="text-muted-foreground">Publicado</dt>
            <dd className="font-bold">{formatDate(part.createdAt)}</dd>
          </dl>

          <div className="grid gap-3 bg-granite p-5">
            <div className="flex items-center gap-3">
              {part.seller.avatar ? (
                <MemberImage
                  photo={part.seller.avatar}
                  alt=""
                  sizes="44px"
                  className="size-11 rounded-full object-cover"
                />
              ) : (
                <Avatar name={part.seller.name} />
              )}
              <div className="grid gap-1">
                <Link href={`/u/${part.seller.handle}`} className="font-bold hover:text-primary">
                  {part.seller.handle}
                </Link>
                {part.seller.car && <GarageBadge car={part.seller.car} />}
              </div>
            </div>
            <p className="text-meta text-muted-foreground">
              {part.seller.level} · membro desde {formatDate(part.seller.since)}
            </p>
            {active &&
              (contact ? (
                <div className="grid gap-2">
                  {contact.whatsapp && (
                    <a
                      href={whatsappLink(contact.whatsapp, part.title)}
                      rel="nofollow noopener"
                      className={buttonVariants({ size: "lg" })}
                    >
                      <MessageCircle aria-hidden /> WhatsApp {formatPhone(contact.whatsapp)}
                    </a>
                  )}
                  {contact.email && (
                    <a
                      href={`mailto:${contact.email}?subject=${encodeURIComponent(`Anúncio no Made by Sweden: ${part.title}`)}`}
                      className={buttonVariants({ variant: "outline", size: "lg" })}
                    >
                      <Mail aria-hidden /> {contact.email}
                    </a>
                  )}
                </div>
              ) : (
                <>
                  <Link
                    href={`/entrar?next=${encodeURIComponent(part.path)}`}
                    className={buttonVariants({ size: "lg" })}
                  >
                    Entre para ver o contato
                  </Link>
                  <p className="text-meta text-muted-foreground">
                    O contato aparece só para quem tem conta, para evitar robôs de spam.
                  </p>
                </>
              ))}
          </div>

          {(mine || staff) && part.status !== "removed" && (
            <section
              aria-labelledby="h-meu"
              className="grid gap-3 border-2 border-dashed border-border p-4"
            >
              <h2 id="h-meu" className="text-label font-bold text-muted-foreground uppercase">
                {mine ? "Seu anúncio" : "Ferramentas da equipe"}
              </h2>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`${part.path}/editar`}
                  className={buttonVariants({ variant: "outline" })}
                >
                  Editar
                </Link>
                {(active || part.status === "expired") && (
                  <StatusOp id={part.id} op="sold" label="Marcar como vendido" back={part.path} />
                )}
                {(active || part.status === "expired") && (
                  <StatusOp id={part.id} op="renew" label="Renovar" back={part.path} />
                )}
                <StatusOp
                  id={part.id}
                  op="delete"
                  label="Excluir"
                  confirm="Excluir o anúncio? Ele some para sempre, com as fotos."
                  back={part.path}
                />
              </div>
            </section>
          )}

          <Callout tone="warning" title="Negocie com segurança">
            <ul className="mt-1 grid list-[square] gap-1 pl-5">
              <li>Prefira ver a peça pessoalmente antes de pagar.</li>
              <li>Desconfie de preços muito abaixo do normal e de pressa para fechar.</li>
              <li>Não envie sinal para desconhecidos.</li>
            </ul>
            <p className="mt-2">
              O Made by Sweden não intermedeia nem garante negociações entre membros.
            </p>
          </Callout>
          {viewer && !mine && active && <ReportLink kind="listing" id={part.id} back={part.path} />}
        </div>
      </Wrap>

      <Section labelledBy="h-descricao">
        <h2 id="h-descricao" className="text-title">
          Descrição
        </h2>
        <p className="max-w-[40rem] text-[1.0625rem] leading-relaxed whitespace-pre-line">
          {part.description}
        </p>
      </Section>

      {others.items.length > 0 && (
        <Section labelledBy="h-outras">
          <h2 id="h-outras" className="text-title">
            Outros anúncios de {part.seller.handle}
          </h2>
          <ul>
            {others.items.map((p) => (
              <PartCard key={p.id} part={p} />
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
