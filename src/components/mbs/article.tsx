import { MessageSquare } from "lucide-react";
import Link from "next/link";

import { type Article, stories, storyHref, TYPE_LABEL } from "@/lib/sample/content";
import { absoluteUrl } from "@/lib/site";

import { AdSlot, Breadcrumbs, Label, ModelBadge, Photo, PhotoCaption } from "./bits";
import { Section, Wrap } from "./layout";
import { ShareButtons } from "./share";
import { StoryCard } from "./story";

const LIST = {
  noticia: ["Notícias", "/noticias"],
  materia: ["Matérias", "/materias"],
  guia: ["Guias", "/guias"],
} as const;

/** News, feature and guide pages (guides add contents, applicability and review date). */
export function ArticlePage({ article }: { article: Article }) {
  const [listLabel, listHref] = LIST[article.type];
  const toc = article.body.filter((b) => b.kind === "h2");
  const related = stories
    .filter((s) => s.slug !== article.slug && s.type !== "noticia")
    .slice(0, 3);
  const url = absoluteUrl(storyHref(article));

  return (
    <article>
      <Wrap as="header" className="grid gap-4 pt-8 pb-8">
        <Breadcrumbs
          items={[
            { label: "Início", href: "/" },
            { label: listLabel, href: listHref },
            { label: article.title },
          ]}
        />
        <Label>
          {article.pressRelease ? "Press release" : TYPE_LABEL[article.type]} · {article.category}
        </Label>
        <h1 className="max-w-[22ch] text-headline">{article.title}</h1>
        {article.dek && (
          <p className="max-w-[40rem] text-lead text-muted-foreground">{article.dek}</p>
        )}
        <p className="text-meta text-muted-foreground">
          Por <span className="font-bold text-foreground">{article.author}</span> · {article.date} ·{" "}
          {article.readMinutes} min de leitura
          {article.reviewedAt && <> · revisado em {article.reviewedAt}</>}
        </p>
      </Wrap>

      <figure className="mx-auto w-full max-w-[76rem] sm:px-8">
        <Photo name={article.plate} ratio="16/9" size="lg" />
        <div className="px-4 sm:px-0">
          <PhotoCaption caption={article.photoCaption} credit={article.credit} />
        </div>
      </figure>

      <Wrap className="grid gap-10 py-10 lg:grid-cols-[1fr_18rem] lg:gap-16">
        <div className="grid min-w-0 content-start gap-8">
          {article.appliesTo && (
            <dl className="grid gap-3 border-2 border-foreground p-5 sm:grid-cols-3">
              <div>
                <dt className="text-label font-bold text-muted-foreground uppercase">Modelos</dt>
                <dd className="mt-1 font-bold">{article.appliesTo.models}</dd>
              </div>
              <div>
                <dt className="text-label font-bold text-muted-foreground uppercase">Anos</dt>
                <dd className="mt-1 font-bold">{article.appliesTo.years}</dd>
              </div>
              <div>
                <dt className="text-label font-bold text-muted-foreground uppercase">Motores</dt>
                <dd className="mt-1 font-bold">{article.appliesTo.engines}</dd>
              </div>
            </dl>
          )}

          <div className="prose-mbs">
            {article.body.map((b, i) => {
              switch (b.kind) {
                case "p":
                  return <p key={i}>{b.text}</p>;
                case "h2":
                  return (
                    <h2 key={i} id={b.id}>
                      {b.text}
                    </h2>
                  );
                case "ul":
                  return (
                    <ul key={i}>
                      {b.items.map((it) => (
                        <li key={it}>{it}</li>
                      ))}
                    </ul>
                  );
                case "quote":
                  return (
                    <blockquote key={i}>
                      <p>{b.text}</p>
                      {b.cite && (
                        <footer className="mt-2 text-meta font-normal text-muted-foreground">
                          {b.cite}
                        </footer>
                      )}
                    </blockquote>
                  );
              }
            })}
          </div>

          {article.source && (
            <p className="text-meta text-muted-foreground">
              Fonte:{" "}
              <a
                href={article.source.url}
                className="font-bold text-primary underline underline-offset-4"
              >
                {article.source.label}
              </a>
            </p>
          )}

          <ShareButtons url={url} title={article.title} />

          <aside aria-labelledby="discuta" className="grid gap-3 bg-granite p-6">
            <h2 id="discuta" className="flex items-center gap-2 text-heading">
              <MessageSquare className="size-5" aria-hidden />
              Discuta no fórum
            </h2>
            <p className="text-muted-foreground">
              Comentários ficam no fórum, num tópico ligado a esta{" "}
              {TYPE_LABEL[article.type].toLowerCase()}:{" "}
              <Link
                href={article.forumTopic.href}
                className="font-bold text-foreground underline underline-offset-4 hover:text-primary"
              >
                {article.forumTopic.title}
              </Link>{" "}
              ({article.forumTopic.replies} respostas).
            </p>
          </aside>
        </div>

        <aside className="grid content-start gap-8 lg:sticky lg:top-6 lg:self-start">
          {toc.length > 1 && article.type === "guia" && (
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
          {article.models && (
            <div className="grid gap-2">
              <h2 className="text-label font-bold text-muted-foreground uppercase">Modelos</h2>
              <ul className="flex flex-wrap gap-2">
                {article.models.map((m) => (
                  <li key={m}>
                    <ModelBadge id={m.toLowerCase()} name={m} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          <AdSlot format="rectangle" />
        </aside>
      </Wrap>

      <Section labelledBy="h-relacionadas">
        <h2 id="h-relacionadas" className="text-title">
          Continue lendo
        </h2>
        <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {related.map((s) => (
            <li key={s.slug}>
              <StoryCard story={s} />
            </li>
          ))}
        </ul>
      </Section>
    </article>
  );
}
