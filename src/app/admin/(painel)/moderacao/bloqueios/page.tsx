import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminHeader } from "@/components/admin/bits";
import { ModerationTabs } from "@/components/admin/moderation";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db/client";
import { LEVELS, UNLOCKS } from "@/lib/forum/levels";
import { blockedLists } from "@/lib/forum/moderation";
import { firstPostArea, reviewFirstPosts } from "@/lib/forum/standing";
import { DISPOSABLE_DOMAINS } from "@/lib/members/disposable-domains";
import { partSettings } from "@/lib/parts/write";

import { domainAction, partsSettingAction, reviewSettingAction, termAction } from "../actions";

export const metadata: Metadata = { title: "Bloqueios | Moderação" };

const BACK = "/admin/moderacao/bloqueios";

export default function BlocksPage({ searchParams }: PageProps<"/admin/moderacao/bloqueios">) {
  return (
    <>
      <AdminHeader
        title="Bloqueios e membros novos"
        lead="Termos e domínios que o fórum segura ou recusa, o que vale para quem acabou de chegar e as regras dos classificados."
      />
      <Suspense fallback={<div className="min-h-svh" />}>
        <Blocks searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Blocks({
  searchParams,
}: {
  searchParams: PageProps<"/admin/moderacao/bloqueios">["searchParams"];
}) {
  await requireStaff("moderation");
  const sp = await searchParams;
  const sql = db();
  const [{ terms, domains }, review, area, areas, parts] = await Promise.all([
    blockedLists(sql),
    reviewFirstPosts(sql),
    firstPostArea(sql),
    sql<{ slug: string; name: string }[]>`
      select slug, name from mbs.forum_categories where active and not staff_only order by sort_order`,
    partSettings(sql),
  ]);
  return (
    <>
      <ModerationTabs current={BACK} ok={sp.ok} erro={sp.erro} />
      <div className="grid gap-12">
        <section aria-labelledby="h-novos" className="grid gap-3">
          <h2 id="h-novos" className="text-heading">
            Membros novos
          </h2>
          <form action={reviewSettingAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="back" value={BACK} />
            <div className="grid gap-1">
              <label htmlFor="count" className="text-sm font-bold">
                Primeiros posts que passam pela equipe
              </label>
              <Input
                id="count"
                name="count"
                inputMode="numeric"
                defaultValue={String(review)}
                className="w-32"
              />
            </div>
            <div className="grid gap-1">
              <label htmlFor="area" className="text-sm font-bold">
                Onde o membro novo começa
              </label>
              <NativeSelect id="area" name="area" defaultValue={area?.slug ?? ""} className="w-64">
                <option value="">Em qualquer área</option>
                {areas.map((a) => (
                  <option key={a.slug} value={a.slug}>
                    Só em {a.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" variant="outline">
              Salvar
            </Button>
          </form>
          <p className="max-w-[48rem] text-meta text-muted-foreground">
            0 desliga a aprovação. Com uma área escolhida, o membro novo só consegue abrir um tópico
            nela (a apresentação) até a equipe aprovar. No primeiro post também há a verificação
            contra robôs (quando o Turnstile estiver configurado). Links para outros sites são
            liberados no nível {UNLOCKS.links.name} ({UNLOCKS.links.min} pontos); antes disso, até 2
            imagens por post e limites menores de frequência. Níveis:{" "}
            {LEVELS.map((l) => `${l.name} (${l.min})`).join(", ")}.
          </p>
        </section>

        <section aria-labelledby="h-pecas" className="grid gap-3">
          <h2 id="h-pecas" className="text-heading">
            Classificados de peças
          </h2>
          <form action={partsSettingAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="back" value={BACK} />
            <div className="grid gap-1">
              <label htmlFor="level" className="text-sm font-bold">
                Quem pode anunciar
              </label>
              <NativeSelect
                id="level"
                name="level"
                defaultValue={String(parts.minLevel)}
                className="w-72 max-w-full"
              >
                {LEVELS.map((l) => (
                  <option key={l.level} value={l.level}>
                    {l.level === 0 ? "Qualquer membro" : `A partir de ${l.name} (${l.min} pontos)`}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1">
              <label htmlFor="days" className="text-sm font-bold">
                Dias no ar
              </label>
              <Input
                id="days"
                name="days"
                inputMode="numeric"
                defaultValue={String(parts.days)}
                className="w-32"
              />
            </div>
            <Button type="submit" variant="outline">
              Salvar
            </Button>
          </form>
          <p className="max-w-[48rem] text-meta text-muted-foreground">
            Membros com sanção ou que ainda não foram aprovados não anunciam em nenhum caso; a
            equipe anuncia sempre. Entre 7 e 180 dias; uma semana antes do fim, o vendedor recebe um
            aviso para renovar. Anúncios com termos marcados como “Revisar” esperam a equipe.
          </p>
        </section>

        <section aria-labelledby="h-termos" className="grid gap-3">
          <h2 id="h-termos" className="text-heading">
            Termos ({terms.length})
          </h2>
          <p className="max-w-[48rem] text-meta text-muted-foreground">
            “Revisar” segura o post para a equipe; “Recusar” não deixa publicar. A busca ignora
            maiúsculas e acentos e procura palavras inteiras.
          </p>
          <form action={termAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="back" value={BACK} />
            <div className="grid gap-1">
              <label htmlFor="term" className="text-sm font-bold">
                Termo
              </label>
              <Input id="term" name="term" required className="w-64 max-w-full" />
            </div>
            <div className="grid gap-1">
              <label htmlFor="action" className="text-sm font-bold">
                O que fazer
              </label>
              <NativeSelect id="action" name="action" defaultValue="review" className="w-40">
                <option value="review">Revisar</option>
                <option value="block">Recusar</option>
              </NativeSelect>
            </div>
            <Button type="submit">Adicionar</Button>
          </form>
          <ul>
            {terms.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center gap-x-4 border-t border-border py-2"
              >
                <span className="font-bold">{t.term}</span>
                <span className="text-meta text-muted-foreground">
                  {t.action === "block" ? "Recusar" : "Revisar"}
                </span>
                <form action={termAction} className="ml-auto">
                  <input type="hidden" name="op" value="remove" />
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="back" value={BACK} />
                  <Button type="submit" variant="ghost" aria-label={`Remover o termo ${t.term}`}>
                    Remover
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="h-dominios" className="grid gap-3">
          <h2 id="h-dominios" className="text-heading">
            Domínios ({domains.length})
          </h2>
          <p className="max-w-[48rem] text-meta text-muted-foreground">
            Links para estes domínios são recusados nos posts, e e-mails neles não conseguem criar
            conta. Além desta lista, {DISPOSABLE_DOMAINS.size.toLocaleString("pt-BR")} provedores de
            e-mail temporário são recusados no cadastro (lista comunitária).
          </p>
          <form action={domainAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="back" value={BACK} />
            <div className="grid gap-1">
              <label htmlFor="domain" className="text-sm font-bold">
                Domínio
              </label>
              <Input
                id="domain"
                name="domain"
                required
                placeholder="exemplo.com"
                className="w-64 max-w-full"
              />
            </div>
            <div className="grid gap-1">
              <label htmlFor="note" className="text-sm font-bold">
                Observação
              </label>
              <Input id="note" name="note" className="w-64 max-w-full" />
            </div>
            <Button type="submit">Bloquear</Button>
          </form>
          <ul>
            {domains.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center gap-x-4 border-t border-border py-2"
              >
                <span className="font-bold">{d.domain}</span>
                {d.note && <span className="text-meta text-muted-foreground">{d.note}</span>}
                <form action={domainAction} className="ml-auto">
                  <input type="hidden" name="op" value="remove" />
                  <input type="hidden" name="id" value={d.id} />
                  <input type="hidden" name="back" value={BACK} />
                  <Button
                    type="submit"
                    variant="ghost"
                    aria-label={`Liberar o domínio ${d.domain}`}
                  >
                    Liberar
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
