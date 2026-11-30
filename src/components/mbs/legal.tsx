import type { Metadata } from "next";

import type { BodyDoc, BodyNode } from "@/lib/content/body";
import { formatDate } from "@/lib/content/format";
import { serverEnv } from "@/lib/env/server";
import { LEGAL_TEXTS, type LegalSlug, legalVersion } from "@/lib/legal";
import { DOCUMENT_TOKEN } from "@/lib/legal/build";

import { Callout } from "./bits";
import { Body } from "./body";
import { PageHeader, Wrap } from "./layout";
import { alternatesFor } from "@/lib/seo/metadata";

/** Fills the controller's CPF/CNPJ, which lives in the environment, not in git (D-101). */
function fill(doc: BodyDoc): BodyDoc {
  const value = serverEnv().LEGAL_CONTROLLER_DOCUMENT ?? "[CPF ou CNPJ a configurar]";
  const map = (n: BodyNode): BodyNode => ({
    ...n,
    ...(n.text ? { text: n.text.replaceAll(DOCUMENT_TOKEN, value) } : {}),
    ...(n.content ? { content: n.content.map(map) } : {}),
  });
  return { type: "doc", content: doc.content.map(map) };
}

/** Legal text kept in code with its version (D-90). */
export function LegalPage({ slug }: { slug: LegalSlug }) {
  const text = LEGAL_TEXTS[slug];
  const version = legalVersion(slug);
  return (
    <>
      <PageHeader title={text.title}>
        <p className="text-meta text-muted-foreground">
          Versão de{" "}
          <time dateTime={version}>{formatDate(new Date(`${version}T12:00:00-03:00`))}</time>
        </p>
      </PageHeader>
      <Wrap className="grid max-w-[48rem] gap-8 pb-16">
        <Callout tone="warning" title="Rascunho para revisão">
          Este texto ainda passa pela revisão de um advogado antes do lançamento. Trechos entre
          colchetes serão completados.
        </Callout>
        <Body doc={fill(text.body)} media={{}} title={text.title} />
      </Wrap>
    </>
  );
}

export function legalMetadata(slug: LegalSlug): Metadata {
  const text = LEGAL_TEXTS[slug];
  return {
    title: text.title,
    description: text.description,
    alternates: alternatesFor(`/${slug}`),
  };
}
