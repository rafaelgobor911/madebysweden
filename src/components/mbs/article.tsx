import { MessageSquare } from "lucide-react";
import Link from "next/link";

import { JsonLd } from "@/components/json-ld";
import { headings } from "@/lib/content/body";
import { formatDate } from "@/lib/content/format";
import { listPosts, pathFor, type Post, TYPE_LABEL, TYPE_PATH } from "@/lib/content/queries";
import { readingMinutes } from "@/lib/content/body";
import { articleJsonLd, breadcrumbJsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl } from "@/lib/site";

import { AdSlot, Breadcrumbs, Label, ModelBadge, Photo, PhotoCaption } from "./bits";
import { Body } from "./body";
import { Section, Wrap } from "./layout";
import { ShareButtons } from "./share";
import { StoryCard } from "./story";

const LIST_LABEL = { news: "Notícias", feature: "Matérias", guide: "Guias" } as const;

/** News, feature and guide pages (guides add contents, applicability and review date). */
export async function ArticlePage({ post, adsOn }: { post: Post; adsOn: boolean }) {
  const type = post.type as keyof typeof LIST_LABEL;
  const listHref = `/${TYPE_PATH[type]}`;
  const toc = headings(post.body);
  const related = (
    await listPosts({ types: ["feature", "guide"], excludeId: post.id, pageSize: 3 })
  ).items;
  const url = absoluteUrl(pathFor(post));
  const crumbs = [
    { label: "Início", href: "/" },
    { label: LIST_LABEL[type], href: listHref },
    { label: post.title },
  ];

  return (
    <article>
      <JsonLd data={articleJsonLd(post)} />
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <Wrap as="header" className="grid gap-4 pt-8 pb-8">
        <Breadcrumbs items={crumbs} />
        <Label>
          {post.isPressRelease ? "Press release" : TYPE_LABEL[post.type]}
          {post.category ? ` · ${post.category.name}` : ""}
        </Label>
        <h1 className="max-w-[22ch] text-headline">{post.title}</h1>
        {post.dek && <p className="max-w-[40rem] text-lead text-muted-foreground">{post.dek}</p>}
        <p className="text-meta text-muted-foreground">
          {post.author && (
            <>
              Por{" "}
              <Link
                href={`/autores/${post.author.handle}`}
                className="font-bold text-foreground hover:text-primary"
              >
                {post.author.name}
              </Link>{" "}
              ·{" "}
            </>
          )}
          <time dateTime={post.publishedAt.toISOString()}>{formatDate(post.publishedAt)}</time> ·{" "}
          {readingMinutes(post.bodyText)} min de leitura
          {post.reviewedAt && <> · revisado em {formatDate(post.reviewedAt)}</>}
        </p>
      </Wrap>

      <figure className="mx-auto w-full max-w-[76rem] sm:px-8">
        <Photo
          name={post.plate}
          media={post.featured}
          ratio="16/9"
          size="lg"
          sizes="(min-width: 1216px) 1152px, 100vw"
          priority
        />
        <div className="px-4 sm:px-0">
          <PhotoCaption
            caption={post.featured?.caption}
            credit={post.featured?.credit ?? post.credit}
            sourceUrl={post.featured?.sourceUrl ?? post.sourceUrl}
          />
        </div>
      </figure>

      <Wrap className="grid gap-10 py-10 lg:grid-cols-[1fr_18rem] lg:gap-16">
        <div className="grid min-w-0 content-start gap-8">
          {post.appliesTo && (
            <dl className="grid gap-3 border-2 border-foreground p-5 sm:grid-cols-3">
              {(
                [
                  ["Modelos", post.appliesTo.models],
                  ["Anos", post.appliesTo.years],
                  ["Motores", post.appliesTo.engines],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-label font-bold text-muted-foreground uppercase">{label}</dt>
                  <dd className="mt-1 font-bold">{value || "—"}</dd>
                </div>
              ))}
            </dl>
          )}

          <Body doc={post.body} media={post.bodyMedia} title={post.title} />

          {post.sourceUrl && (
            <p className="text-meta text-muted-foreground">
              Fonte:{" "}
              <a
                href={post.sourceUrl}
                className="font-bold text-primary underline underline-offset-4"
              >
                {post.isPressRelease
                  ? "Press release original"
                  : (post.sourceName ?? "link original")}
                {post.sourceName && post.isPressRelease ? ` (em inglês), ${post.sourceName}` : ""}
              </a>
            </p>
          )}

          {post.tags.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Tags">
              {post.tags.map((t) => (
                <li key={t.slug}>
                  <Link
                    href={`/tags/${t.slug}`}
                    className="inline-flex min-h-9 items-center bg-granite px-3 text-sm font-bold hover:text-primary"
                  >
                    #{t.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <ShareButtons url={url} title={post.title} />

          <aside aria-labelledby="discuta" className="grid gap-3 bg-granite p-6">
            <h2 id="discuta" className="flex items-center gap-2 text-heading">
              <MessageSquare className="size-5" aria-hidden />
              Discuta no fórum
            </h2>
            {post.forumTopicUrl ? (
              <p className="text-muted-foreground">
                Comentários ficam no fórum, num tópico ligado a esta{" "}
                {TYPE_LABEL[post.type].toLowerCase()}.{" "}
                <Link
                  href={post.forumTopicUrl}
                  className="font-bold text-foreground underline underline-offset-4 hover:text-primary"
                >
                  Ir para a discussão
                </Link>
              </p>
            ) : (
              <p className="text-muted-foreground">
                O tópico de discussão é aberto no fórum assim que o texto é publicado.
              </p>
            )}
          </aside>
        </div>

        <aside className="grid content-start gap-8 lg:sticky lg:top-6 lg:self-start">
          {toc.length > 1 && post.type === "guide" && (
            <nav aria-labelledby="sumario" className="grid gap-2">
              <h2 id="sumario" className="text-label font-bold text-muted-foreground uppercase">
                Sumário
              </h2>
              <ol className="grid border-l-2 border-foreground">
                {toc.map((h) => (
                  <li key={h.id}>
                    <a
                      href={`#${h.id}`}
                      className="flex min-h-11 items-center pl-4 font-bold hover:text-primary"
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {post.models.length > 0 && (
            <div className="grid gap-2">
              <h2 className="text-label font-bold text-muted-foreground uppercase">Modelos</h2>
              <ul className="flex flex-wrap gap-2">
                {post.models.map((m) => (
                  <li key={m.id}>
                    <ModelBadge id={m.id} name={m.name} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          <AdSlot format="rectangle" enabled={adsOn} />
        </aside>
      </Wrap>

      {related.length > 0 && (
        <Section labelledBy="h-relacionadas">
          <h2 id="h-relacionadas" className="text-title">
            Continue lendo
          </h2>
          <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((s) => (
              <li key={s.id}>
                <StoryCard post={s} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </article>
  );
}
