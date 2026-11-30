import type { Metadata } from "next";
import { Suspense } from "react";

import { createTopicAction } from "@/app/(site)/forum/actions";
import { TopicForm } from "@/components/forum/topic-form";
import { Breadcrumbs } from "@/components/mbs/bits";
import { PageHeader, Wrap } from "@/components/mbs/layout";
import { emptyDoc } from "@/lib/content/body";
import { db } from "@/lib/db/client";
import { listSections } from "@/lib/forum/queries";
import { isForumStaff } from "@/lib/forum/rules";
import { forumViewer, viewerGate } from "@/lib/forum/session";
import { Callout } from "@/components/mbs/bits";
import { publicEnv } from "@/lib/env/public";
import { turnstileEnabled } from "@/lib/security/turnstile";
import { listGarage, modelGroups, vehicleLabel } from "@/lib/members/garage";
import { requireMember } from "@/lib/members/session";

export const metadata: Metadata = { title: "Novo tópico | Fórum", robots: { index: false } };

export default function NewTopicPage(props: PageProps<"/forum/novo">) {
  return (
    <>
      <PageHeader title="Novo tópico">
        <Breadcrumbs items={[{ label: "Fórum", href: "/forum" }, { label: "Novo tópico" }]} />
      </PageHeader>
      <Wrap className="pb-16">
        <Suspense fallback={<div className="min-h-svh" />}>
          <NewTopic {...props} />
        </Suspense>
      </Wrap>
    </>
  );
}

async function NewTopic({ searchParams }: PageProps<"/forum/novo">) {
  const sp = await searchParams;
  const slug = typeof sp.categoria === "string" ? sp.categoria : "";
  const { profile } = await requireMember(`/forum/novo${slug ? `?categoria=${slug}` : ""}`);
  const viewer = await forumViewer();
  const staff = viewer ? isForumStaff(viewer.role) : false;
  const { gate, blocked } = await viewerGate(viewer);
  if (blocked) {
    return (
      <Callout tone="warning" title="Você não pode abrir tópicos agora">
        {blocked}
      </Callout>
    );
  }
  const sql = db();
  const [sections, models, garage] = await Promise.all([
    listSections(),
    modelGroups(sql),
    listGarage(sql, profile.id),
  ]);
  const intro = gate?.introArea ?? null;
  // A new member starts with their introduction (D-100).
  const allowed = sections
    .map((s) => ({
      ...s,
      categories: s.categories.filter(
        (c) => (staff || !c.staffOnly) && (!intro || c.slug === intro.slug),
      ),
    }))
    .filter((s) => s.categories.length);
  const preselected = allowed
    .flatMap((s) => s.categories)
    .find((c) => c.slug === (intro?.slug ?? slug));
  return (
    <TopicForm
      action={createTopicAction}
      initial={{
        categoryId: preselected?.id ?? "",
        kind: "discussion",
        title: "",
        modelId: "",
        year: "",
        engine: "",
        km: "",
        eventStartsAt: "",
        eventPlace: "",
      }}
      body={emptyDoc()}
      sections={allowed}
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
      canChangeCategory
      draftKey="mbs-draft-new-topic"
      submitLabel="Publicar tópico"
      reviewNote={
        intro
          ? `Como você é novo por aqui, comece pela sua apresentação em ${intro.name}: conte quem você é e qual é o seu Volvo. A equipe aprova e o fórum fica liberado para você.`
          : gate?.review
            ? "Como você é novo por aqui, o seu primeiro tópico passa pela equipe antes de aparecer no fórum."
            : null
      }
      turnstileSiteKey={
        gate?.firstPost && turnstileEnabled() ? publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY : undefined
      }
      cancelHref={preselected ? `/forum/${preselected.slug}` : "/forum"}
    />
  );
}
