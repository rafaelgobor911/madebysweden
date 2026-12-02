@AGENTS.md

# CLAUDE.md: convenções do projeto

**Made by Sweden (MBS)**, madebysweden.com.br: portal independente de entusiastas Volvo no Brasil, com notícias, matérias, guias técnicos, hubs por modelo, fórum completo e classificados de peças. Marca-mãe do ecossistema que inclui o **Buy My Volvo (BMV)**, buymyvolvo.com.br (repositório `rafaelgobor911/buymyvolvo`). Dono do projeto: Rafa (Instagram @madebysweden.br).

## Antes de começar qualquer sessão

Leia, nesta ordem: `docs/PLANO-MBS.md` (o plano, fases e regras), este arquivo, `docs/PROGRESSO.md` (onde estamos) e, conforme a tarefa, `docs/ARQUITETURA.md` e `docs/DECISOES.md`.

## Forma de trabalho

- **Uma fase por vez** (`docs/PLANO-MBS.md`, seção 7). Ao terminar, rode `npm run check` e `npm run test:e2e`, confira as telas no celular e no desktop, entregue o relatório de fase (seção 8 do plano) e **pare até o Rafa aprovar**.
- **O Rafa revisa sem terminal.** A cada entrega, gere a prévia (`npm run build`, `npm start` e `npm run preview:export`) e publique como artifact privado no claude.ai, sempre no mesmo endereço: https://claude.ai/artifact/ErEaykSAvLNNeh1qCeAja4. Quando houver staging na Vercel, ele substitui a prévia: a cada entrega, atualize o branch `staging` com o branch da fase (`git push origin phase-N:staging`, com `--force-with-lease` quando a fase mudar) e mande o endereço ao Rafa (D-54). Desde o lançamento (01/12/2026), a `main` é a produção (madebysweden.com.br) e o `staging` continua gerando a prévia; os outros branches não geram build (`vercel.json`, D-53 e D-57).
- Mantenha atualizados: `CLAUDE.md`, `docs/PROGRESSO.md`, `docs/DECISOES.md` e `docs/ARQUITETURA.md`.
- **Decisões técnicas:** decida, registre em `docs/DECISOES.md` e siga. **Produto, visual ou qualquer coisa que afete o BMV:** pergunte antes.
- **Idiomas:** converse e documente em **português do Brasil**. Código, identificadores, tabelas, colunas, branches e commits em **inglês**. Interface toda em PT-BR: datas dd/mm/aaaa, moeda R$, fuso `America/Sao_Paulo`.
- Um branch por fase (`phase-0`, `phase-1`…), commits pequenos e descritivos, merge na `main` depois da aprovação. **Nada vai para produção sem autorização do Rafa.**
- Dados de exemplo realistas (seeds) a cada fase, para o Rafa revisar navegando.
- Testes automatizados nas partes críticas: pipeline de releases, autenticação, permissões, moderação.
- Evite dependências pesadas; justifique cada dependência nova em `docs/DECISOES.md`.

## O BMV é somente leitura

- Leia o BMV para aprender e integrar, mas **não altere o código nem a configuração dele** sem autorização explícita do Rafa (vale também para o projeto do Supabase e a Vercel do BMV).
- Achou algo no BMV que parece bug ou que vai atrapalhar a integração? Anote em `docs/OBSERVACOES-BMV.md`; não corrija.
- Para ler: `git clone --depth 1 https://github.com/rafaelgobor911/buymyvolvo` fora deste repositório.

## Stack

Mesma do BMV (D-01). Detalhes em `docs/ARQUITETURA.md`.

- **Next.js 16** (App Router, TypeScript estrito, Server Components). `cacheComponents` e `partialPrefetching` ligados: os dados são dinâmicos por padrão e o cache é opt-in com `"use cache"`. **Antes de usar uma API do Next, leia o guia em `node_modules/next/dist/docs/`**: esta versão difere do que você conhece. `middleware` agora se chama `proxy`.
- **Tailwind CSS v4** (loader `@tailwindcss/turbopack` no `next.config.ts`, sem PostCSS). Componentes no padrão shadcn/ui `base-nova` (Base UI, não Radix), restilizados para a Granito. Tokens em `src/app/globals.css`; tema claro e escuro com `next-themes` (classe `.dark`).
- **Design:** a fonte da verdade visual é o `DESIGN.md` (direção Granito); o guia navegável é `/estilo`. Mudou cor, tipo ou componente? Atualize os dois. Cantos retos, sem sombras, um único acento (verde-pinho), Albert Sans.
- **Supabase** (Postgres, Auth, Storage), SQL direto com o driver `postgres`, sem ORM (a partir da Fase 2). Todas as tabelas no **schema `mbs`**; nunca crie nem altere nada no schema `public`, que é do BMV (D-07).
- **IA:** SDK da Anthropic, modelo em variável de ambiente, structured outputs + Zod. Antes de mexer no código da API, carregue a skill `claude-api`.
- **Testes:** Vitest (`*.test.ts` ao lado do código; `tests/unit/`) e Playwright (`tests/e2e/`, projetos `desktop` e `mobile`, com axe WCAG 2.1 AA).

## Comandos

| Comando                                          | O que faz                                                                                             |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `npm run dev`                                    | Servidor de desenvolvimento (http://localhost:3000)                                                   |
| `npm run build`                                  | Build de produção                                                                                     |
| `npm run build:vercel`                           | O que a Vercel roda: prepara o banco do staging (só em prévia com modo de demonstração) e faz o build |
| `npm run lint`                                   | ESLint (`lint:fix` corrige)                                                                           |
| `npm run format`                                 | Prettier com ordenação de classes Tailwind (`format:check` só verifica)                               |
| `npm run typecheck`                              | Gera os tipos de rota e roda `tsc --noEmit`                                                           |
| `npm test`                                       | Vitest (`test:watch` em modo watch)                                                                   |
| `npm run test:e2e`                               | Playwright, desktop + celular                                                                         |
| `npm run check`                                  | format:check + lint + typecheck + test + build (critério de fim de fase)                              |
| `npm run preview:export -- <url> <arquivo.html>` | Prévia estática em um arquivo, lida de um `npm start` rodando                                         |
| `npm run content:import-press -- <pasta>`        | Importa releases guardados em arquivo (`content/press/`), publicados com a data original (`--apply`)  |
| `npm run db:status`                              | Migrations aplicadas e pendentes do banco em `DATABASE_URL`                                           |
| `npm run db:migrate`                             | Aplica as migrations pendentes (`supabase/migrations/`)                                               |
| `npm run db:bootstrap`                           | Estrutura da produção, nada fictício, idempotente (D-113)                                             |
| `npm run db:backup -- <pasta>`                   | Backup cifrado do schema `mbs` e das fotos (precisa de `BACKUP_PASSPHRASE`, D-115)                    |
| `npm run db:restore -- <arquivo>`                | Restaura um backup (`--replace`, `--media`, `--to-production`)                                        |
| `npm run db:seed`                                | Dados de exemplo (recusa o banco do BMV; remoto só com `MBS_ALLOW_REMOTE_SEED=staging`)               |
| `npm run db:setup`                               | Bootstrap dos papéis do Supabase (local) + migrate + seed                                             |
| `npm run db:reset`                               | Apaga e recria o schema `mbs` (só banco local)                                                        |
| `npm run taxonomy:check`                         | Compara a cópia da taxonomia (`src/lib/taxonomy/bmv-data.ts`) com a do BMV (D-106)                    |
| `npm run audit:lighthouse -- [url] [pasta]`      | Lighthouse no celular nas páginas principais, contra um `npm start` com indexação ligada (D-111)      |

A partir da Fase 2, o build, o `npm test` e o e2e precisam de um Postgres 16 local: `DATABASE_URL` (com `npm run db:setup` uma vez) e `TEST_DATABASE_URL` (banco descartável, recriado pelos testes de integração). O e2e recria o banco local com o seed antes de rodar e sobe o servidor com o modo de demonstração e o login de teste (`playwright.config.ts`).

Na nuvem do Claude Code, o e2e usa o Chromium pré-instalado:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/pw-browsers/chromium npm run test:e2e
```

## Estrutura

```
src/
  app/              rotas: (site)/ com cabeçalho e rodapé (home, notícias, matérias, guias, categorias, tags, autores, arquivo, busca, modelos, institucionais, fórum, peças, perfil, estilo), admin/ (painel), api/cron/, feed.xml, sitemap, robots, media/
  components/       site/ (barra do ecossistema, cabeçalho, rodapé, tema), ui/ (botão, campos), mbs/ (design system, renderizador do texto, cartões de peça e de carro do BMV), admin/ (editor, seletor de mídia, formulário do post), account/ (formulários da conta), forum/ (editor do fórum, formulários e botões do tópico), parts/ (formulário do anúncio), analytics/ (aviso de cookies e Google Analytics)
  lib/
    env/            validação das variáveis (schema.ts, public.ts, server.ts) e trava de produção (production.ts)
    db/             cliente Postgres: db() e asAnon() (leitura pública com RLS)
    content/        consultas públicas com cache, texto do editor (body.ts), datas
    admin/          acesso e papéis, login, posts, catálogo, perfis
    media/          processamento (sharp), armazenamento, biblioteca
    jobs/           tarefas agendadas (runner, index com a lista, publish-scheduled)
    releases/       pipeline de press releases (leitura da caixa, tradução, rascunho, aviso)
    ai/             chamada estruturada ao Claude, preços e sugestões
    auth/           login: interface única, Supabase (staging/produção) e login local (dev/testes)
    members/        contas de membros: regras, perfis, garagem, privacidade (LGPD), limites, sessão
    forum/          fórum: leituras (queries), escrita (write), texto (body), regras, notificações, matéria ↔ tópico, endereços, moderação, anti-spam, níveis, situação do membro (standing)
    legal/          Termos, Privacidade, Regras do fórum e Cookies (rascunhos versionados com LEGAL_VERSIONS)
    security/       Turnstile (verificação contra robôs)
    email/          envio dos e-mails de conta (SMTP + registro) e modelos
    seo/            metadados e dados estruturados
    taxonomy/       modelos do BMV (cópia) + clássicos
    site.ts         nome, endereços, menus e aviso de independência
    parts/          classificados de peças: regras, leituras (queries), escrita (write) e expiração
    bmv/            carros do Buy My Volvo: contrato da API (cars.ts) e leitura com cache (client.ts)
    analytics/      consentimento de cookies e Google Analytics (só depois de permitido)
    monitoring/     erros do servidor (registro, painel, resumo por e-mail)
    maintenance.ts  modo manutenção (página 503 servida pelo proxy)
    sample/         hub de exemplo usado só pelo seed
  proxy.ts          senha do staging, modo manutenção, sessão do painel, noindex do /admin
  instrumentation.ts  erros do servidor → mbs.error_events
scripts/db/         CLI do banco (migrate, bootstrap, seed, reset), estrutura real (structure.ts) e backups
scripts/data/       dados guardados no código (lista de e-mails temporários) e conferência da taxonomia com o BMV
scripts/audit/      auditoria Lighthouse (Fase 8)
scripts/content/    importação de releases guardados em arquivo (D-125)
content/press/      releases em arquivo (.md + foto), um lote por pasta
supabase/           migrations/ (schema mbs) e local/bootstrap.sql (papéis do Supabase no Postgres local)
tests/
  e2e/              Playwright (desktop + celular), inclusive o fluxo do painel
  integration/      Vitest com Postgres de verdade (TEST_DATABASE_URL)
  unit/             testes que não cabem ao lado do código
  stubs/            módulos vazios para os testes
fixtures/releases/  e-mails de press release anonimizados (Fase 3)
tests/fixtures/bmv/ resposta de exemplo da API do BMV (teste de contrato)
docs/               PLANO-MBS.md, ARQUITETURA.md, DECISOES.md, PROGRESSO.md, OBSERVACOES-BMV.md, STAGING.md (passo a passo do staging), AUDITORIA-FASE-8.md (Lighthouse antes e depois), LANCAMENTO.md (checklist do go-live), GUIA-OPERACAO.md (dia a dia)
.github/workflows/  ci.yml, db-migrate.yml ("Banco: migrations"), jobs.yml (tarefas a cada 15 min), backup.yml ("Banco: backup"), uptime.yml ("Site: disponibilidade")
```

## Variáveis de ambiente

- Segredos **só** em variáveis de ambiente. **Nunca** commite `.env*` (o `.gitignore` bloqueia). Mantenha o `.env.example` atualizado a cada variável nova.
- Públicas (`NEXT_PUBLIC_*`) passam por `src/lib/env/public.ts`, com referência literal (o Next precisa disso para inlinar). Segredos passam por `serverEnv()` em `src/lib/env/server.ts`, que importa `server-only`.
- Cada módulo exige o que usa com `requireKeys(serverEnv(), [...])`, que lista com clareza o que falta.
- `NEXT_PUBLIC_ALLOW_INDEXING=true` só em produção, no lançamento. Sem ela, o site inteiro é `noindex` e o `robots.txt` bloqueia tudo.
- `NEXT_PUBLIC_DEMO_MODE` e `ADMIN_TEST_LOGIN_EMAIL` só em local, e2e e staging. O build de produção da Vercel falha se estiverem ligados ou se faltar algo obrigatório (`src/lib/env/production.ts`).

## Painel e conteúdo

- Toda página e toda Server Action do painel chamam `requireStaff(área)`; o layout sozinho não protege.
- Toda escrita do painel registra no `audit_log` e chama `updateTag("content")` para limpar o cache público.
- O texto dos posts é JSON do TipTap, desenhado por `src/components/mbs/body.tsx`, que só aceita blocos conhecidos. Bloco novo no editor exige o bloco correspondente no renderizador e em `src/lib/content/body.ts`.
- Leituras públicas sempre por `asAnon()` (RLS do papel `anon`), nunca pelo `db()` direto.

## Contas (Fase 4)

- Login sempre por `authBackend()` (`src/lib/auth`); no staging e na produção é o Supabase, compartilhado com o BMV. Nunca use os e-mails do Supabase (`signInWithOtp`, `resetPasswordForEmail`): o MBS gera o token (`generateLink`) e manda o próprio e-mail (D-72).
- Páginas da conta chamam `requireMember(caminho)`; quem não completou as boas-vindas ou não aceitou a versão atual dos termos é levado à etapa certa.
- Tudo o que a pessoa edita passa pelo id do próprio perfil (`src/lib/members/garage.ts`); ninguém altera dado de outra pessoa.
- Excluir conta apaga os dados do MBS e nunca o login compartilhado (D-75).

## Fórum (Fase 5)

- Toda escrita passa por `src/lib/forum/write.ts`, que confere a permissão (`canEdit`, `isForumStaff`); as Server Actions só traduzem o formulário e aplicam os limites (`FORUM_RATE`).
- O texto de membro sempre passa por `sanitizeForumBody` (`src/lib/forum/body.ts`); bloco novo no editor do fórum exige o bloco na lista de lá e no renderizador.
- Leituras públicas do fórum por `src/lib/forum/queries.ts` (anon, sem cache, dentro de `<Suspense>`); o que é por pessoa (reações, seguir, notificações) pelo servidor.
- Ações da equipe registram no `audit_log`. Contadores do tópico e da área sempre por `recount`/`recountCategory`.
- Responder atualiza a página no lugar (`refresh()`), sem `redirect` para a mesma página com âncora.
- Toda notícia, matéria e guia publicado ganha tópico por `ensureArticleTopic` (D-85).

## Moderação (Fase 6)

- Toda escrita do fórum começa por `memberGate` (`src/lib/forum/standing.ts`): sanção, nível, permissões e membro novo. Nenhuma escrita nova pode pular isso.
- Texto de membro passa por `judgeContent` (`src/lib/forum/spam.ts`): recusa ou retém para a equipe. Post retido fica "pending" e só avisa seguidores quando aprovado (`topicPublished`, `replyPublished`).
- Ações de moderação só por `src/lib/forum/moderation.ts`, sempre com `audit_log` e aviso ao membro. O painel chama `requireStaff("moderation")`.
- Textos legais no código (`src/lib/legal/`): mudou o texto de Termos, Privacidade ou Regras, mude a data em `LEGAL_VERSIONS` (todos aceitam de novo).
- Turnstile só com as duas chaves; sem elas, desligado.
- Membro novo só abre a apresentação (área em `forum_first_post_area`) até ser aprovado (D-100).
- CPF/CNPJ do responsável só pela variável `LEGAL_CONTROLLER_DOCUMENT`, nunca no código (o repositório é público, D-101).

## Classificados de peças (Fase 7)

- Toda escrita passa por `src/lib/parts/write.ts`, que começa por `sellerGate` (sanção, apresentação aprovada, nível mínimo do painel) e passa o texto por `judgeContent`; as Server Actions (`pecas/actions.ts`) só traduzem o formulário e aplicam o limite (`FORUM_RATE.parts`).
- O contato do anúncio (WhatsApp, e-mail) nunca sai para visitantes: `anon` não tem permissão nessas colunas; mostre só por `listingContact`, para quem tem conta.
- Leituras públicas por `src/lib/parts/queries.ts` (anon); o dono e a equipe também veem os anúncios fora do ar.
- Moderação de anúncios só por `src/lib/forum/moderation.ts` (tipo "listing"), como a do fórum.

## Carros do BMV (Fase 7)

- Só pelo adaptador `src/lib/bmv/` (API REST do Supabase do BMV, chave anon, D-102). Coluna nova na consulta: confira que o BMV a libera para `anon` e atualize o exemplo em `tests/fixtures/bmv/` e o teste de contrato.
- Sem `BMV_SUPABASE_URL`/`BMV_SUPABASE_ANON_KEY`, ou com o BMV fora do ar, as páginas mostram só os links: nunca deixe uma página depender do BMV para abrir.
- Mudou a taxonomia no BMV? Rode `npm run taxonomy:check` e copie para `bmv-data.ts` (e uma migration para o banco).

## SEO, desempenho e medição (Fase 8)

- Página pública nova: `alternates: alternatesFor(caminho)` (canônico + link do RSS) e, se tiver `openGraph` próprio, `openGraphFor({...})`, que mantém o nome do site e a imagem padrão (`src/lib/seo/metadata.ts`).
- Componente de cliente não importa `@/components/mbs/bits` nem nada que chegue a `@/lib/env/public` (leva o `zod` ao navegador): use `@/components/mbs/callout` e módulos sem dependências de servidor. Peças pesadas (o editor do fórum) entram por `next/dynamic` (`forum/lazy-editor.tsx`).
- Google Analytics só por `src/components/analytics/analytics.tsx`, e só depois do consentimento (D-108). Nada de outro script de terceiros sem passar pelo aviso de cookies e pela Política de cookies.
- Antes de entregar algo que mexe em várias páginas, rode `npm run audit:lighthouse` contra o build de produção; a meta é 90+ em desempenho, acessibilidade e SEO.

## Produção e operação (Fase 9)

- O que a produção precisa para abrir mora em `scripts/db/structure.ts` e entra pelo `db:bootstrap`, que só insere o que falta. Nunca ponha dado fictício ali (o fictício fica no seed).
- Tabela nova com dado de membro: confira que o backup a leva (vai junto com o schema `mbs`) e que a exclusão de conta trata dela.
- Erro de servidor nunca guarda query string, cabeçalhos, corpo nem e-mail (`lib/monitoring/errors.ts`).
- Mudanças na produção (migrations, bootstrap, restauração, domínio) só com o OK do Rafa, seguindo `docs/LANCAMENTO.md` e `docs/GUIA-OPERACAO.md`.

## Press releases (Fase 3)

- O pipeline nunca publica: `translate-releases` só cria rascunhos (regra 4). Nenhum código novo pode mudar isso.
- Chamadas ao Claude sempre por `structuredCall` (`src/lib/ai/claude.ts`); modelos nas variáveis `ANTHROPIC_MODEL_*`. Antes de mexer, carregue a skill `claude-api`.
- Imagens só de hosts da lista em `src/lib/releases/deps.ts`; nunca siga os links de rastreamento dos e-mails.
- Releases reais para teste ficam em `fixtures/releases/`, sempre sem dados do destinatário (cabeçalhos, links e pixel pessoais removidos).
- Releases antigos (arquivo) entram por `content/press/<lote>/*.md` e pelo workflow "Conteúdo: importar releases" (D-125), nunca com os contatos da assessoria; é um caminho à mão, separado do pipeline.

## Regras inegociáveis

1. **Site independente.** Nada de logo da Volvo (Iron Mark), wordmark, fontes proprietárias (Volvo Novum, Volvo Broad) ou qualquer coisa que faça o site parecer oficial. Uso da marca só descritivo.
2. **Aviso de independência no rodapé de todas as páginas** (`site.independenceNotice`): sem vínculo com a Volvo Car Corporation ou a Volvo Car Brasil, marcas dos seus titulares. Há teste e2e para isso.
3. **Imagens de press releases** sempre com crédito ("Foto: Volvo Cars / divulgação") e link para a fonte original.
4. **O pipeline de releases nunca publica sozinho:** tudo entra como rascunho para revisão humana.
5. **BMV somente leitura** (seção acima).
6. **LGPD:** dado pessoal mínimo; IP só em hash com salt; uploads sem EXIF/GPS; exportar e excluir conta; analytics só com consentimento.
7. **Acessibilidade WCAG 2.1 AA** e mobile-first: contraste, foco visível, texto alternativo, teclado, alvos de toque de 44px no celular.
8. Textos jurídicos (termos, privacidade, regras) são **rascunhos para revisão de advogado**.
9. Não invente dados (especificações, preços, números de comunidade) sem fonte.
