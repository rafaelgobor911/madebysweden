import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { editReplyAction, editTopicAction } from "@/app/(site)/forum/actions";
import { PostForm } from "@/components/forum/post-form";
import { TopicForm } from "@/components/forum/topic-form";
import { Breadcrumbs } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { db } from "@/lib/db/client";
import { getTopic, listSections, topicNumber } from "@/lib/forum/queries";
import { canEdit, isForumStaff, toLocalDateTime } from "@/lib/forum/rules";
import { forumViewer } from "@/lib/forum/session";
import { listGarage, modelGroups, vehicleLabel } from "@/lib/members/garage";
import { requireMember } from "@/lib/members/session";

export const metadata: Metadata = { title: "Editar | Fórum", robots: { index: false } };

export default function EditPage(props: PageProps<"/forum/t/[slug]/editar">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Edit {...props} />
    </Suspense>
  );
}

async function Edit({ params, searchParams }: PageProps<"/forum/t/[slug]/editar">) {
  const { slug } = await params;
  const sp = await searchParams;
  const replyId = typeof sp.resposta === "string" ? sp.resposta : null;
  const number = topicNumber(slug);
  const topic = number ? await getTopic(number) : null;
  if (!topic) notFound();
  const { profile } = await requireMember(
    `${topic.path}/editar${replyId ? `?resposta=${replyId}` : ""}`,
  );
  const viewer = (await forumViewer())!;
  const staff = isForumStaff(viewer.role);
  const crumbs = [
    { label: "Fórum", href: "/forum" },
    { label: topic.category.name, href: `/forum/${topic.category.slug}` },
    { label: topic.title, href: topic.path },
  ];
  const closedForMe = topic.status === "closed" && !staff;

  if (replyId) {
    const post = topic.posts.find((p) => p.id === replyId);
    if (!post || !canEdit(viewer, post.author?.id ?? null) || closedForMe) notFound();
    return (
      <>
        <PageHeader title="Editar resposta">
          <Breadcrumbs items={crumbs} />
        </PageHeader>
        <Wrap className="max-w-[48rem] pb-16">
          <PostForm
            action={editReplyAction.bind(null, post.id)}
            label="Texto da resposta"
            submitLabel="Salvar alterações"
            initial={post.body}
            path={topic.path}
            cancelHref={`${topic.path}#post-${post.id}`}
          />
        </Wrap>
      </>
    );
  }

  if (!canEdit(viewer, topic.authorId) || closedForMe) notFound();
  const sql = db();
  const [sections, models, garage] = await Promise.all([
    listSections(),
    modelGroups(sql),
    listGarage(sql, profile.id),
  ]);
  return (
    <>
      <PageHeader title="Editar tópico">
        <Breadcrumbs items={crumbs} />
      </PageHeader>
      <Wrap className="pb-16">
        <TopicForm
          action={editTopicAction.bind(null, topic.id)}
          initial={{
            categoryId: topic.categoryId,
            kind: topic.kind,
            title: topic.title,
            modelId: topic.modelId ?? "",
            year: topic.year ? String(topic.year) : "",
            engine: topic.engine ?? "",
            km: topic.km !== null ? String(topic.km) : "",
            eventStartsAt: toLocalDateTime(topic.eventStartsAt),
            eventPlace: topic.eventPlace ?? "",
          }}
          body={topic.body}
          sections={sections}
          models={models}
          garage={garage
            .filter((g) => g.ownership === "own")
            .map((g) => ({
              id: g.id,
              label: vehicleLabel(g),
              modelId: g.modelId,
              year: g.year,
              version: g.version,
              km: g.km,
            }))}
          canChangeCategory={staff}
          submitLabel="Salvar alterações"
          cancelHref={topic.path}
        />
      </Wrap>
    </>
  );
}
