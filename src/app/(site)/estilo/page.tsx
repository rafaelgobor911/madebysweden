import type { Metadata } from "next";

import {
  AdSlot,
  Avatar,
  Breadcrumbs,
  Callout,
  EmptyState,
  GarageBadge,
  Label,
  ModelBadge,
  MoreLink,
  Pagination,
  Photo,
  PhotoCaption,
  SolvedBadge,
  StatusBadge,
} from "@/components/mbs/bits";
import { PostFrame, PostMeta, TopicRow } from "@/components/mbs/forum";
import { PageHeader, Section } from "@/components/mbs/layout";
import { CarCard, CarRow, PartCard } from "@/components/mbs/market";
import type { BmvCar } from "@/lib/bmv/cars";
import { ShareButtons } from "@/components/mbs/share";
import { StoryCard, StoryListItem, StoryRow } from "@/components/mbs/story";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { listPosts } from "@/lib/content/queries";
import type { TopicListItem } from "@/lib/forum/queries";
import type { PartSummary } from "@/lib/parts/queries";

// Fictitious examples: out of search engines.
export const metadata: Metadata = { title: "Guia de estilo", robots: { index: false } };

const COLORS = [
  {
    name: "Fundo",
    token: "--background",
    use: "Página: branco puro no claro, quase preto no escuro",
  },
  { name: "Texto", token: "--foreground", use: "Texto principal, títulos, bordas fortes (2px)" },
  {
    name: "Texto secundário",
    token: "--muted-foreground",
    use: "Metadados, legendas, linhas finas de apoio",
  },
  { name: "Granito", token: "--granite", use: "Lugar da foto, faixas, selo de garagem, hover" },
  { name: "Linha", token: "--border", use: "Divisórias de 1px entre itens de lista" },
  {
    name: "Verde-pinho",
    token: "--primary",
    use: "Único acento: links, ação principal, rótulos, resolvido",
  },
  { name: "Pinho suave", token: "--pine-soft", use: "Fundo do selo Resolvido e da solução aceita" },
  { name: "Faixa verde", token: "--pine", use: "Única superfície grande colorida (Instagram)" },
  { name: "Tinta", token: "--ink", use: "Barra do ecossistema e rodapé" },
  { name: "Atenção", token: "--warning-soft", use: "Avisos de segurança (dicas de negociação)" },
  { name: "Erro", token: "--destructive", use: "Erros de formulário e ações destrutivas" },
] as const;

const TYPE = [
  {
    role: "Display",
    cls: "text-display",
    spec: "800 · 36→76px · entrelinha 1,02",
    sample: "Quando trocar o fluido do ERAD",
  },
  {
    role: "Headline",
    cls: "text-headline",
    spec: "800 · 32→52px · títulos de página",
    sample: "XC60 T8 usado: o que observar",
  },
  {
    role: "Title",
    cls: "text-title",
    spec: "800 · 24→30px · títulos de seção",
    sample: "No fórum agora",
  },
  {
    role: "Heading",
    cls: "text-heading",
    spec: "700 · 18px · títulos de card e tópico",
    sample: "Barulho no ERAD do XC60 T8 2019",
  },
  {
    role: "Lead",
    cls: "text-lead text-muted-foreground",
    spec: "400 · 19px · linha fina",
    sample: "O que é o ERAD e como saber se o seu carro está no prazo.",
  },
  {
    role: "Texto",
    cls: "text-base",
    spec: "400 · 16px (17px em matérias) · entrelinha 1,6",
    sample: "Pilot Assist, Google built-in e Drive-E ficam com o nome original.",
  },
  {
    role: "Meta",
    cls: "text-meta text-muted-foreground",
    spec: "400 · 14px",
    sample: "Por Rafa · 22/11/2026 · 7 min de leitura",
  },
  {
    role: "Rótulo",
    cls: "text-label font-bold text-primary uppercase",
    spec: "700 · 12px · caixa alta, +8% de espaço",
    sample: "Manutenção e Guias",
  },
] as const;

function Swatch({ token, dark }: { token: string; dark?: boolean }) {
  return (
    <span className={dark ? "dark" : undefined}>
      <span
        className="block h-10 w-full border border-border"
        style={{ background: `var(${token})` }}
      />
    </span>
  );
}

function Demo({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 content-start gap-4">
      <h3 className="text-label font-bold text-muted-foreground uppercase">{title}</h3>
      {children}
    </div>
  );
}

/** Navigable style guide: tokens, type, grid and every component (Phase 1 deliverable). */
export default async function StyleGuidePage() {
  const [{ items: features }, { items: news }] = await Promise.all([
    listPosts({ type: "feature", pageSize: 2 }),
    listPosts({ type: "news", pageSize: 2 }),
  ]);
  return (
    <>
      <PageHeader
        title="Guia de estilo"
        lead="Direção Granito: branco puro, quase preto, um único verde-pinho, cantos retos e uma só família tipográfica, a Albert Sans. Tema claro e escuro. As regras completas estão no DESIGN.md do repositório."
      >
        <nav aria-label="Seções do guia" className="min-w-0">
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 text-sm font-bold">
            {[
              "cores",
              "tipografia",
              "grid",
              "botoes",
              "campos",
              "selos",
              "cards",
              "forum",
              "navegacao",
              "avisos",
              "anuncios",
            ].map((id) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="inline-flex h-11 items-center border border-foreground px-3 whitespace-nowrap capitalize hover:bg-granite"
                >
                  {id === "botoes"
                    ? "Botões"
                    : id === "navegacao"
                      ? "Navegação"
                      : id === "forum"
                        ? "Fórum"
                        : id === "anuncios"
                          ? "Anúncios"
                          : id}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageHeader>

      <Section id="cores" labelledBy="h-cores">
        <h2 id="h-cores" className="text-title">
          Cores
        </h2>
        <p className="max-w-[40rem] text-muted-foreground">
          Uma cor de acento, o verde-pinho, para o que se clica e o que indica solução. Superfícies
          grandes são neutras; a faixa verde do Instagram é a única exceção. Todo token tem a versão
          escura, e os contrastes de texto passam no WCAG 2.1 AA nos dois temas.
        </p>
        <div className="overflow-x-auto" role="region" aria-label="Tabela de cores" tabIndex={0}>
          <table className="w-full min-w-[36rem] border-collapse text-left text-meta">
            <thead>
              <tr className="border-b-2 border-foreground">
                <th className="py-2 pr-4 font-bold">Nome</th>
                <th className="w-24 py-2 pr-4 font-bold">Claro</th>
                <th className="w-24 py-2 pr-4 font-bold">Escuro</th>
                <th className="py-2 font-bold">Uso</th>
              </tr>
            </thead>
            <tbody>
              {COLORS.map((c) => (
                <tr key={c.token} className="border-b border-border">
                  <td className="py-3 pr-4">
                    <span className="font-bold">{c.name}</span>
                    <br />
                    <code className="text-[0.75rem] text-muted-foreground">{c.token}</code>
                  </td>
                  <td className="py-3 pr-4">
                    <Swatch token={c.token} />
                  </td>
                  <td className="py-3 pr-4">
                    <Swatch token={c.token} dark />
                  </td>
                  <td className="py-3 text-muted-foreground">{c.use}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="tipografia" labelledBy="h-tipografia">
        <h2 id="h-tipografia" className="text-title">
          Tipografia
        </h2>
        <p className="max-w-[40rem] text-muted-foreground">
          Albert Sans em quatro pesos (400, 500, 700 e 800), servida pelo próprio site. A hierarquia
          vem do tamanho e do peso, com espaçamento apertado nos títulos.
        </p>
        <ul className="grid">
          {TYPE.map((t) => (
            <li
              key={t.role}
              className="grid gap-2 border-t border-border py-5 md:grid-cols-[12rem_1fr] md:gap-8"
            >
              <div>
                <p className="font-bold">{t.role}</p>
                <p className="text-[0.8125rem] text-muted-foreground">{t.spec}</p>
              </div>
              <p className={t.cls}>{t.sample}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="grid" labelledBy="h-grid">
        <h2 id="h-grid" className="text-title">
          Grid e espaçamento
        </h2>
        <ul className="grid max-w-[40rem] list-[square] gap-1.5 pl-5 text-muted-foreground">
          <li>
            Contêiner de 76rem (1216px), margem lateral de 16px no celular e 32px a partir de 640px.
          </li>
          <li>
            Pontos de quebra: 640px (duas colunas), 1024px (três colunas e navegação completa).
          </li>
          <li>
            Escala de 4px. Dentro de componentes: 8, 12 e 16px. Entre blocos: 24, 32 e 48px. Seções:
            48px, abertas por uma linha.
          </li>
          <li>
            Cantos retos em tudo; só o avatar é redondo. Profundidade por tom e por linha, sem
            sombras.
          </li>
          <li>No celular, tudo o que se toca tem pelo menos 44px de altura.</li>
        </ul>
        <div className="grid max-w-[40rem] gap-2" aria-hidden>
          {[4, 8, 12, 16, 24, 32, 48].map((n) => (
            <div
              key={n}
              className="flex items-center gap-3 text-[0.8125rem] text-muted-foreground tabular-nums"
            >
              <span className="w-10">{n}px</span>
              <span className="h-3 bg-primary" style={{ width: n * 4 }} />
            </div>
          ))}
        </div>
      </Section>

      <Section id="botoes" labelledBy="h-botoes">
        <h2 id="h-botoes" className="text-title">
          Botões
        </h2>
        <div className="grid gap-10 md:grid-cols-2">
          <Demo title="Variantes">
            <div className="flex flex-wrap gap-3">
              <Button>Publicar</Button>
              <Button variant="outline">Seguir tópico</Button>
              <Button variant="secondary">Salvar rascunho</Button>
              <Button variant="ghost">Responder</Button>
              <Button variant="destructive">Excluir</Button>
              <Button variant="link">Ver todas</Button>
            </div>
          </Demo>
          <Demo title="Tamanhos e estados">
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm">Pequeno 36px</Button>
              <Button>Padrão 44px</Button>
              <Button size="lg">Grande 48px</Button>
              <Button disabled>Desabilitado</Button>
            </div>
          </Demo>
          <Demo title="Link de ação">
            <MoreLink href="/noticias">Todas as notícias</MoreLink>
          </Demo>
        </div>
      </Section>

      <Section id="campos" labelledBy="h-campos">
        <h2 id="h-campos" className="text-title">
          Campos de formulário
        </h2>
        <form className="grid max-w-[40rem] gap-5">
          <Field
            label="Título do tópico"
            hint="Diga o modelo, o ano e o problema. Ex.: ERAD do XC60 T8 2019 com zumbido."
          >
            {(p) => <Input {...p} defaultValue="Barulho no ERAD do XC60 T8 2019" />}
          </Field>
          <Field label="E-mail" error="Confira o e-mail: falta o @.">
            {(p) => <Input {...p} type="email" defaultValue="marina.gmail.com" />}
          </Field>
          <Field label="Modelo">
            {(p) => (
              <NativeSelect {...p} defaultValue="xc60">
                <option value="xc60">XC60</option>
                <option value="xc90">XC90</option>
              </NativeSelect>
            )}
          </Field>
          <Field label="Mensagem">
            {(p) => <Textarea {...p} placeholder="Escreva com calma." />}
          </Field>
          <fieldset className="grid gap-1">
            <legend className="mb-1 text-sm font-bold">Tipo de tópico</legend>
            {["Discussão", "Pergunta técnica", "Projeto", "Evento"].map((t, i) => (
              <label key={t} className="flex min-h-11 items-center gap-3">
                <input
                  type="radio"
                  name="tipo"
                  defaultChecked={i === 1}
                  className="size-5 accent-primary"
                />
                {t}
              </label>
            ))}
          </fieldset>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" defaultChecked className="size-5 accent-primary" />
            Li e aceito as regras do fórum
          </label>
        </form>
      </Section>

      <Section id="selos" labelledBy="h-selos">
        <h2 id="h-selos" className="text-title">
          Selos e rótulos
        </h2>
        <div className="grid gap-8 md:grid-cols-2">
          <Demo title="Rótulo de categoria">
            <Label>Elétricos e Híbridos</Label>
          </Demo>
          <Demo title="Modelo (leva ao hub)">
            <div className="flex flex-wrap gap-2">
              <ModelBadge id="xc60" name="XC60" />
              <ModelBadge id="ex30" name="EX30" />
            </div>
          </Demo>
          <Demo title="Garagem e solução">
            <div className="flex flex-wrap items-center gap-2">
              <GarageBadge car="XC60 T8 2019" />
              <SolvedBadge />
            </div>
          </Demo>
          <Demo title="Situação">
            <div className="flex flex-wrap gap-2">
              <StatusBadge status="ativo" />
              <StatusBadge status="vendido" />
              <StatusBadge status="expirado" />
              <StatusBadge status="rascunho" />
              <StatusBadge status="em_revisao" />
              <StatusBadge status="agendado" />
            </div>
          </Demo>
          <Demo title="Avatar">
            <div className="flex items-center gap-3">
              <Avatar name="Marina C." size="sm" />
              <Avatar name="Marina C." />
              <Avatar name="Marina C." size="lg" />
            </div>
          </Demo>
        </div>
      </Section>

      <Section id="cards" labelledBy="h-cards">
        <h2 id="h-cards" className="text-title">
          Cards de conteúdo
        </h2>
        <div className="grid gap-10 lg:grid-cols-3">
          <Demo title="Card com foto">{features[0] && <StoryCard post={features[0]} />}</Demo>
          <Demo title="Linha de notícia">
            <ol>
              {news.slice(0, 2).map((p) => (
                <StoryRow key={p.id} post={p} />
              ))}
            </ol>
          </Demo>
          <Demo title="Foto com crédito">
            <figure>
              <Photo name="Ghent" ratio="16/9" size="md" />
              <PhotoCaption
                caption="Robô AEON na fábrica de Ghent."
                credit="Foto: Volvo Cars / divulgação."
              />
            </figure>
          </Demo>
        </div>
        <Demo title="Item de lista com miniatura">
          <ul>{features[1] && <StoryListItem post={features[1]} />}</ul>
        </Demo>
        <div className="grid gap-10 lg:grid-cols-2">
          <Demo title="Anúncio de peça">
            <ul>
              <PartCard part={EXAMPLE_PART} />
            </ul>
          </Demo>
          <Demo title="Carro do Buy My Volvo">
            <CarRow>
              <CarCard car={EXAMPLE_CAR} />
            </CarRow>
          </Demo>
        </div>
      </Section>

      <Section id="forum" labelledBy="h-forum">
        <h2 id="h-forum" className="text-title">
          Fórum
        </h2>
        <Demo title="Linha de tópico">
          <ul>
            {EXAMPLE_TOPICS.map((t) => (
              <TopicRow key={t.id} topic={t} now={EXAMPLE_NOW} />
            ))}
          </ul>
        </Demo>
        <Demo title="Post: solução aceita, aguardando aprovação e oculto (só a equipe vê)">
          <div>
            {(["visible", "pending", "hidden"] as const).map((status) => (
              <PostFrame
                key={status}
                id={`exemplo-post-${status}`}
                author={EXAMPLE_AUTHOR}
                solution={status === "visible"}
                status={status}
                meta={<PostMeta createdAt={EXAMPLE_NOW} editedAt={null} />}
              >
                <p>Passei por isso no meu XC90: a troca do fluido resolveu o zumbido.</p>
              </PostFrame>
            ))}
          </div>
        </Demo>
      </Section>

      <Section id="navegacao" labelledBy="h-navegacao">
        <h2 id="h-navegacao" className="text-title">
          Navegação
        </h2>
        <div className="grid gap-8 md:grid-cols-2">
          <Demo title="Trilha">
            <Breadcrumbs
              items={[
                { label: "Fórum", href: "/forum" },
                { label: "Técnico" },
                { label: "Híbridos (T8)" },
              ]}
            />
          </Demo>
          <Demo title="Paginação">
            <Pagination page={2} pages={4} hrefFor={(n) => `/noticias?pagina=${n}`} />
          </Demo>
          <Demo title="Compartilhar (WhatsApp primeiro)">
            <ShareButtons
              url="https://madebysweden.com.br/materias/xc60-t8-usado-o-que-observar"
              title="XC60 T8 usado"
            />
          </Demo>
          <Demo title="Ícone do site">
            <div className="flex items-end gap-4">
              {/* the generated icons (src/app/icon.tsx and apple-icon.tsx) */}
              <img
                src="/apple-icon"
                alt="Ícone do site: MBS em amarelo sobre azul"
                width={72}
                height={72}
              />
              <img src="/icon" alt="" width={32} height={32} />
              <img src="/icon" alt="" width={16} height={16} />
            </div>
            <p className="mt-3 text-meta text-muted-foreground">
              As cores da bandeira da Suécia, só no ícone.
            </p>
          </Demo>
          <Demo title="Cabeçalho e rodapé">
            <p className="text-muted-foreground">
              Veja no topo e no fim desta página: barra do ecossistema, nome tipográfico, navegação,
              busca, tema, entrar e o menu do celular; no rodapé, o aviso de independência.
            </p>
          </Demo>
        </div>
      </Section>

      <Section id="avisos" labelledBy="h-avisos">
        <h2 id="h-avisos" className="text-title">
          Avisos e estados
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Callout title="Informação">O contato aparece só para quem tem conta.</Callout>
          <Callout tone="success" title="Tópico resolvido">
            A resposta aceita aparece em destaque.
          </Callout>
          <Callout tone="warning" title="Negocie com segurança">
            Não envie sinal para desconhecidos.
          </Callout>
          <Callout tone="error" title="Não foi possível publicar">
            Confira sua conexão e tente de novo.
          </Callout>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <EmptyState
            title="Nenhum tópico ainda"
            action={<Button variant="outline">Começar uma conversa</Button>}
          >
            Seja a primeira pessoa a perguntar sobre este modelo.
          </EmptyState>
          <EmptyState
            title="Página não encontrada"
            action={<MoreLink href="/">Voltar para a página inicial</MoreLink>}
          >
            O endereço pode ter mudado ou ainda não existir.
          </EmptyState>
        </div>
      </Section>

      <Section id="anuncios" labelledBy="h-anuncios">
        <h2 id="h-anuncios" className="text-title">
          Espaços de anúncio
        </h2>
        <p className="max-w-[40rem] text-muted-foreground">
          Preparados e desligados (D-20). Quando ligados no painel, aparecem com o rótulo
          &ldquo;Publicidade&rdquo; e um fundo granito, sempre separados do conteúdo. Nunca no meio
          do fórum nem antes do título de uma matéria.
        </p>
        <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
          <AdSlot format="leaderboard" preview />
          <AdSlot format="rectangle" preview />
        </div>
      </Section>
    </>
  );
}

const EXAMPLE_NOW = new Date("2026-11-28T12:00:00-03:00");

/** A Buy My Volvo card as the adapter returns it (fictitious; the real ones come from the BMV). */
const EXAMPLE_CAR: BmvCar = {
  id: "exemplo",
  title: "Volvo XC60 T8 Inscription",
  years: "2019/2020",
  km: "61.000 km",
  price: "R$ 219.900",
  place: "Campinas/SP",
  modelId: "xc60",
  modelName: "XC60",
  url: "https://buymyvolvo.com.br/volvo/xc60",
  photo: null,
};

const EXAMPLE_PART: PartSummary = {
  id: "exemplo-peca",
  number: 2207,
  slug: "rodas-19-originais-xc60-2-geracao",
  path: "/pecas/rodas-19-originais-xc60-2-geracao-2207",
  title: 'Rodas 19" originais com pneus, XC60 2ª geração',
  category: { id: "rodas-e-pneus", name: "Rodas e pneus" },
  condition: "used",
  priceCents: 650_000,
  city: "Curitiba",
  uf: "PR",
  status: "active",
  fits: [{ modelId: "xc60", name: "XC60", yearFrom: 2018, yearTo: 2025 }],
  cover: null,
  createdAt: EXAMPLE_NOW,
  expiresAt: EXAMPLE_NOW,
};

const EXAMPLE_AUTHOR = {
  id: "exemplo",
  handle: "tecnico.ricardo",
  name: "Ricardo",
  avatar: null,
  car: "XC90 T8 2018",
  since: new Date("2025-01-12T12:00:00-03:00"),
  reputation: 9,
  level: "Amaciando",
  team: false,
};

/** Static examples for the style guide (the forum itself reads the database). */
const EXAMPLE_TOPICS: TopicListItem[] = [
  {
    id: "exemplo-1",
    number: 1042,
    slug: "barulho-no-erad-do-xc60-t8-2019",
    path: "/forum/t/barulho-no-erad-do-xc60-t8-2019-1042",
    title: "Barulho no ERAD do XC60 T8 2019",
    kind: "question",
    status: "open",
    pinned: false,
    solved: true,
    category: { slug: "hibridos-t8", name: "Híbridos (T8)" },
    author: { handle: "marina.c", name: "Marina C.", car: "XC60 T8 Inscription 2019" },
    repliesCount: 3,
    viewsCount: 412,
    lastPostAt: new Date("2026-11-27T15:10:00-03:00"),
    createdAt: new Date("2026-11-26T10:00:00-03:00"),
    modelId: "xc60",
    year: 2019,
    engine: "T8",
  },
  {
    id: "exemplo-2",
    number: 1036,
    slug: "encontro-volvo-em-curitiba-14-12",
    path: "/forum/t/encontro-volvo-em-curitiba-14-12-1036",
    title: "Encontro Volvo em Curitiba (14/12)",
    kind: "event",
    status: "open",
    pinned: true,
    solved: false,
    category: { slug: "encontros-e-eventos", name: "Encontros e eventos" },
    author: { handle: "clube.pr", name: "Clube PR", car: null },
    repliesCount: 12,
    viewsCount: 980,
    lastPostAt: new Date("2026-11-25T19:40:00-03:00"),
    createdAt: new Date("2026-11-20T12:00:00-03:00"),
    modelId: null,
    year: null,
    engine: null,
  },
];
