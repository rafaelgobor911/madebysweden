import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";

import { replyAction } from "@/app/(site)/forum/actions";
import { FollowTopicButton } from "@/components/forum/follow";
import { PostForm } from "@/components/forum/post-form";
import {
  DeleteReply,
  EditLink,
  ModerateButtons,
  QuoteLink,
  Reactions,
  ReportLink,
  SolutionButton,
} from "@/components/forum/post-tools";
import { StaffTools } from "@/components/forum/staff-tools";
import { JsonLd } from "@/components/json-ld";
import { Breadcrumbs, Callout, SolvedBadge } from "@/components/mbs/bits";
import { Body } from "@/components/mbs/body";
import { EventBox, PostFrame, PostMeta, TopicRow, TopicStats } from "@/components/mbs/forum";
import { Section, Wrap } from "@/components/mbs/layout";
import { buttonVariants } from "@/components/ui/button";
import { bodyToText, emptyDoc } from "@/lib/content/body";
import { db } from "@/lib/db/client";
import { excerpt } from "@/lib/forum/body";
import { markTopicRead } from "@/lib/forum/notifications";
import {
  forumMedia,
  getTopic,
  KIND_LABEL,
  listSections,
  listTopics,
  topicNumber,
  viewerState,
} from "@/lib/forum/queries";
import { canEdit, isForumStaff } from "@/lib/forum/rules";
import { forumViewer, viewerGate } from "@/lib/forum/session";
import { introMessage } from "@/lib/forum/standing";
import { publicEnv } from "@/lib/env/public";
import { turnstileEnabled } from "@/lib/security/turnstile";
import { countView } from "@/lib/forum/write";
import { breadcrumbJsonLd, forumTopicJsonLd } from "@/lib/seo/json-ld";
import { alternatesFor, openGraphFor } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/forum/t/[slug]">): Promise<Metadata> {
  const number = topicNumber((await params).slug);
  const topic = number ? await getTopic(number) : null;
  if (!topic) return {};
  return {
    title: topic.title,
    description: excerpt(topic.bodyText, 160),
    alternates: alternatesFor(topic.path),
    openGraph: openGraphFor({ type: "article", title: topic.title, url: topic.path }),
  };
}

export default function TopicPage(props: PageProps<"/forum/t/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Topic {...props} />
    </Suspense>
  );
}

const fmtKm = (km: number) => `${km.toLocaleString("pt-BR")} km`;

async function Topic({ params, searchParams }: PageProps<"/forum/t/[slug]">) {
  const { slug } = await params;
  const number = topicNumber(slug);
  const viewer = await forumViewer();
  const staff = viewer ? isForumStaff(viewer.role) : false;
  const topic = number
    ? await getTopic(number, viewer ? { profileId: viewer.profileId, staff } : undefined)
    : null;
  if (!topic) notFound();
  // Old or partial addresses go to the current one (the number is what counts).
  if (decodeURIComponent(slug) !== topic.path.slice("/forum/t/".length))
    permanentRedirect(topic.path);

  const sp = await searchParams;
  const { gate, blocked } = await viewerGate(viewer);
  const [media, state, sections, related] = await Promise.all([
    forumMedia([topic.body, ...topic.posts.map((p) => p.body)]),
    viewer
      ? viewerState(
          viewer.profileId,
          topic.id,
          topic.posts.map((p) => p.id),
        )
      : null,
    staff ? listSections() : null,
    listTopics({ categoryId: topic.categoryId, pageSize: 6 }),
  ]);
  after(async () => {
    await countView(db(), topic.id);
    if (viewer) await markTopicRead(db(), viewer.profileId, topic.id);
  });

  const path = topic.path;
  const closed = topic.status === "closed";
  const publicTopic = topic.status === "open" || closed;
  const canReply =
    Boolean(viewer) && !blocked && !gate?.introArea && publicTopic && (!closed || staff);
  const canEditTopic = viewer ? canEdit(viewer, topic.authorId) && (!closed || staff) : false;
  const canMarkSolution =
    topic.kind === "question" && viewer ? canEdit(viewer, topic.authorId) : false;
  const reacted = (kind: "topic" | "post", id: string) => ({
    like: state?.reacted.has(`${kind}:${id}:like`) ?? false,
    useful: state?.reacted.has(`${kind}:${id}:useful`) ?? false,
  });
  const solution = topic.posts.find((p) => p.id === topic.solutionPostId);
  const quoteId = typeof sp.citar === "string" ? sp.citar : null;
  const quoted = canReply && quoteId ? topic.posts.find((p) => p.id === quoteId) : undefined;
  const car = [
    topic.modelName && [
      "Modelo",
      topic.generationName ? `${topic.modelName} (${topic.generationName})` : topic.modelName,
    ],
    topic.year && ["Ano", String(topic.year)],
    topic.engine && ["Motor", topic.engine],
    topic.km !== null && ["Km", fmtKm(topic.km)],
  ].filter(Boolean) as [string, string][];
  const crumbs = [
    { label: "Fórum", href: "/forum" },
    { label: topic.sectionName },
    { label: topic.category.name, href: `/forum/${topic.category.slug}` },
  ];
  const others = related.items.filter((t) => t.id !== topic.id).slice(0, 5);
  const turnstileKey =
    gate?.firstPost && turnstileEnabled() ? publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY : undefined;
  const reviewNote = gate?.review
    ? "Como você é novo por aqui, a sua primeira participação passa pela equipe antes de aparecer."
    : null;

  return (
    <>
      <JsonLd
        data={forumTopicJsonLd({
          ...topic,
          author: topic.author,
          posts: topic.posts.map((p) => ({ ...p, text: bodyToText(p.body) })),
        })}
      />
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <Wrap as="header" className="grid gap-4 pt-8 pb-6">
        <Breadcrumbs items={crumbs} />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-label font-bold text-muted-foreground uppercase">
            {KIND_LABEL[topic.kind]}
          </span>
          {topic.solved && <SolvedBadge />}
          {topic.pinned && <span className="text-[0.8125rem] font-bold">Fixado</span>}
          {closed && (
            <span className="text-[0.8125rem] font-bold text-muted-foreground">Fechado</span>
          )}
        </div>
        <h1 className="max-w-[26ch] text-headline">{topic.title}</h1>
        {car.length > 0 && (
          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-meta">
            {car.map(([k, v]) => (
              <div key={k} className="flex gap-1.5">
                <dt className="text-muted-foreground">{k}:</dt>
                <dd className="font-bold">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TopicStats replies={topic.repliesCount} views={topic.viewsCount} />
          {viewer ? (
            <FollowTopicButton
              topicId={topic.id}
              following={state?.following ?? false}
              path={path}
            />
          ) : (
            <Link
              href={`/entrar?next=${encodeURIComponent(path)}`}
              className={buttonVariants({ variant: "outline" })}
            >
              Entre para seguir
            </Link>
          )}
        </div>
      </Wrap>

      <Wrap className="grid gap-8 pb-12">
        {sp.denuncia === "enviada" && (
          <Callout tone="success" title="Denúncia enviada. Obrigado!">
            A equipe vai olhar. Quem foi denunciado não sabe quem denunciou.
          </Callout>
        )}
        {topic.status === "pending" && (
          <Callout tone="warning" title="Aguardando aprovação da equipe">
            Por enquanto, só {staff ? "o autor e a equipe veem" : "você e a equipe veem"} este
            tópico. Ele aparece no fórum assim que for aprovado.
          </Callout>
        )}
        {topic.status === "hidden" && (
          <Callout tone="error" title="Tópico oculto pela equipe">
            Só a equipe vê este tópico.
          </Callout>
        )}
        {topic.kind === "event" && topic.eventStartsAt && (
          <EventBox startsAt={topic.eventStartsAt} place={topic.eventPlace} />
        )}
        {solution && (
          <Callout tone="success" title="Este tópico tem uma solução">
            <a href={`#post-${solution.id}`} className="font-bold underline underline-offset-4">
              Ir para a resposta de {solution.author?.handle ?? "usuário removido"}
            </a>
          </Callout>
        )}

        <div>
          <PostFrame
            id="topico"
            author={topic.authorProfile}
            meta={<PostMeta createdAt={topic.createdAt} editedAt={topic.editedAt} />}
            actions={
              <>
                {publicTopic && (
                  <Reactions
                    target={{ kind: "topic", id: topic.id }}
                    likes={topic.likes}
                    useful={topic.useful}
                    reacted={reacted("topic", topic.id)}
                    canReact={Boolean(viewer) && !blocked && viewer?.profileId !== topic.authorId}
                    path={path}
                  />
                )}
                {canEditTopic && topic.status !== "hidden" && <EditLink href={`${path}/editar`} />}
                {viewer && publicTopic && viewer.profileId !== topic.authorId && (
                  <ReportLink kind="topic" id={topic.id} back={path} />
                )}
                {staff && (topic.status === "pending" || topic.status === "hidden") && (
                  <ModerateButtons kind="topic" id={topic.id} status={topic.status} path={path} />
                )}
              </>
            }
          >
            <Body doc={topic.body} media={media} title={topic.title} ugc />
          </PostFrame>

          {topic.article && (
            <Callout title="Matéria relacionada" className="my-2">
              <Link href={topic.article.path} className="font-bold underline underline-offset-4">
                {topic.article.title}
              </Link>
            </Callout>
          )}

          {topic.posts.map((p) => {
            const mine = viewer?.profileId === p.author?.id;
            const isSolution = p.id === topic.solutionPostId;
            const visible = p.status === "visible";
            const editable = viewer
              ? canEdit(viewer, p.author?.id ?? null) && (!closed || staff) && p.status !== "hidden"
              : false;
            return (
              <PostFrame
                key={p.id}
                id={`post-${p.id}`}
                author={p.author}
                solution={isSolution}
                status={p.status}
                meta={<PostMeta createdAt={p.createdAt} editedAt={p.editedAt} />}
                actions={
                  <>
                    {visible && (
                      <Reactions
                        target={{ kind: "post", id: p.id }}
                        likes={p.likes}
                        useful={p.useful}
                        reacted={reacted("post", p.id)}
                        canReact={Boolean(viewer) && !blocked && !mine}
                        path={path}
                      />
                    )}
                    {canReply && visible && <QuoteLink path={path} postId={p.id} />}
                    {canMarkSolution && visible && (
                      <SolutionButton
                        topicId={topic.id}
                        postId={p.id}
                        active={isSolution}
                        path={path}
                      />
                    )}
                    {editable && <EditLink href={`${path}/editar?resposta=${p.id}`} />}
                    {editable && <DeleteReply postId={p.id} path={path} />}
                    {viewer && visible && !mine && (
                      <ReportLink kind="post" id={p.id} back={`${path}#post-${p.id}`} />
                    )}
                    {staff && !mine && (
                      <ModerateButtons kind="post" id={p.id} status={p.status} path={path} />
                    )}
                  </>
                }
              >
                {p.quote && (
                  <blockquote className="mb-4 border-l-4 border-border bg-granite px-4 py-3 text-meta">
                    <a href={`#post-${p.quote.id}`} className="font-bold hover:text-primary">
                      {p.quote.authorHandle ?? "usuário removido"} escreveu:
                    </a>
                    <p className="mt-1 text-muted-foreground">
                      {p.quote.excerpt ? excerpt(p.quote.excerpt, 220) : "Resposta removida."}
                    </p>
                  </blockquote>
                )}
                <Body doc={p.body} media={media} title={topic.title} ugc />
              </PostFrame>
            );
          })}
        </div>

        <div id="responder" className="scroll-mt-24 border-t-2 border-foreground pt-8">
          {canReply ? (
            <PostForm
              action={replyAction.bind(null, topic.id)}
              label="Responder"
              submitLabel="Enviar resposta"
              initial={emptyDoc()}
              draftKey={`mbs-draft-reply-${topic.id}`}
              path={path}
              reviewNote={reviewNote}
              turnstileSiteKey={turnstileKey}
              quote={
                quoted
                  ? {
                      id: quoted.id,
                      author: quoted.author?.handle ?? null,
                      excerpt: excerpt(bodyToText(quoted.body), 200),
                      cancelHref: `${path}#responder`,
                    }
                  : null
              }
            />
          ) : blocked ? (
            <Callout tone="warning" title="Você não pode responder agora">
              {blocked}
            </Callout>
          ) : gate?.introArea && publicTopic && !closed ? (
            <Callout title="Comece se apresentando">
              {introMessage(gate.introArea)}{" "}
              <Link
                href={`/forum/novo?categoria=${gate.introArea.slug}`}
                className="font-bold underline underline-offset-4"
              >
                Escrever a minha apresentação
              </Link>
            </Callout>
          ) : !publicTopic ? (
            <Callout title="Respostas depois da aprovação">
              O tópico recebe respostas assim que a equipe aprovar.
            </Callout>
          ) : closed ? (
            <Callout title="Tópico fechado">Este tópico não recebe mais respostas.</Callout>
          ) : (
            <Callout title="Quer responder?">
              <Link
                href={`/entrar?next=${encodeURIComponent(`${path}#responder`)}`}
                className="font-bold underline underline-offset-4"
              >
                Entre
              </Link>{" "}
              ou{" "}
              <Link href="/cadastro" className="font-bold underline underline-offset-4">
                crie sua conta
              </Link>{" "}
              para participar.
            </Callout>
          )}
        </div>

        {staff && sections && publicTopic && (
          <StaffTools
            topicId={topic.id}
            path={path}
            pinned={topic.pinned}
            closed={closed}
            categoryId={topic.categoryId}
            sections={sections}
          />
        )}
      </Wrap>

      {others.length > 0 && (
        <Section labelledBy="h-mais">
          <h2 id="h-mais" className="text-title">
            Mais em {topic.category.name}
          </h2>
          <ul>
            {others.map((t) => (
              <TopicRow key={t.id} topic={t} showCategory={false} />
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
