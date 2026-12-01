# Arquitetura do Made by Sweden

> **Status:** aprovada pelo Rafa em 28/11/2026 (Fase 0), com as respostas às perguntas P1–P9 incorporadas (seção 16).
> As decisões e os motivos ficam em [`DECISOES.md`](DECISOES.md).

## 1. Visão geral

```
                    madebysweden.com.br  (DNS na Hostinger)
                               │
                 ┌─────────────▼──────────────┐
                 │  App Next.js do MBS (Vercel)│   buymyvolvo.com.br (Vercel)
                 │  portal · fórum · peças ·   │   app Next.js do BMV
                 │  contas · painel /admin     │   (outro repositório, intocado)
                 └──────┬──────────────┬──────┘            │
                        │              │                   │
             SQL direto │              │ /api/cron/<job>   │
                        ▼              │ (agendador)       │
        ┌───────────────────────────────────────────────────▼─────┐
        │ Supabase  (aprovado: o mesmo projeto do BMV)             │
        │  auth.users: conta única do ecossistema                  │
        │  schema mbs: todas as tabelas do MBS                     │
        │  schema public: tabelas do BMV (o MBS só lê anúncios     │
        │  públicos, com o papel anon e as mesmas regras do site)  │
        │  Storage: imagens do MBS em bucket próprio               │
        └──────────────────────────────────────────────────────────┘
                        ▲                        ▲
     IMAP (a cada 15 min)│                        │ API da Anthropic
   releases@madebysweden │                        │ (tradução e sugestões)
   (e-mail da Hostinger) │                        │
```

Um único app Next.js serve o portal, o fórum, os classificados de peças, as contas e o painel administrativo. O BMV continua um app separado, com o próprio repositório e o próprio deploy. Os dois sites se ligam pela conta única, pelos carros do BMV nos hubs de modelo e pelo visual de família.

## 2. O que o BMV ensina

Li o repositório `rafaelgobor911/buymyvolvo` inteiro (código, migrations, `CLAUDE.md`, `docs/plano.md`, `RUNBOOK.md`, `DESIGN.md`, `PRODUCT.md`). Somente leitura; nada foi alterado.

| Tema              | BMV hoje                                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack             | Next.js 16.4 (App Router, Cache Components), TypeScript estrito, Tailwind v4, shadcn/ui `base-nova` (Base UI), Zod                           |
| Dados             | Supabase: Postgres com SQL direto (driver `postgres`, sem ORM), RLS em toda tabela, grants por coluna, leituras públicas como `anon`         |
| Contas            | Supabase Auth: Google e link por e-mail; admin por `ADMIN_EMAILS`; login de teste só em modo de prévia                                       |
| Hospedagem        | **Vercel Hobby** (`iad1`) + Supabase (`us-east-1`). **A Hostinger guarda só o DNS** do `buymyvolvo.com.br`                                   |
| Tarefas           | Rotas `/api/cron/<job>` com `CRON_SECRET`, chamadas de hora em hora pelo GitHub Actions; trava, registro em `job_runs`, ensaio (`dry-run`)   |
| IA                | SDK da Anthropic, modelo em variável, structured outputs + Zod, prompt de sistema em cache, custo registrado por execução                    |
| Imagens           | `sharp` no servidor: gira, reduz, grava WebP (1600 e 640 px) sem EXIF/GPS; Supabase Storage                                                  |
| Qualidade         | Vitest, Playwright (desktop + celular) com axe (WCAG 2.1 AA, claro e escuro); `npm run check` como critério de fim de fase                   |
| Visual            | Neutros frios + um acento (Azul Fiorde), Geist, sem sombras nos cards, alvos de toque de 44px, claro e escuro. Fonte da verdade: `DESIGN.md` |
| Forma de trabalho | Fases com aprovação, código e commits em inglês, interface em PT-BR, `audit_log` em toda escrita do admin                                    |

O MBS adota tudo isso. Os pontos que podem atrapalhar a integração estão em [`OBSERVACOES-BMV.md`](OBSERVACOES-BMV.md).

## 3. Stack

Mesma stack e mesmas convenções do BMV (regra principal do plano). O fórum não pede nada que ela não atenda.

| Camada      | Escolha                                                                                         | Observação                                                                |
| ----------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| App         | Next.js 16.4.5, React 19.3, TypeScript estrito                                                  | Mesmas versões do BMV (o `package-lock.json` partiu do dele)              |
| Estilo      | Tailwind v4 + shadcn/ui `base-nova` (Base UI)                                                   | shadcn entra na Fase 1, com o design system                               |
| Banco       | Postgres no Supabase, SQL direto com `postgres`, migrations em `supabase/migrations/`           | Todas as tabelas no schema `mbs` (seção 5)                                |
| Contas      | Supabase Auth: e-mail e senha com confirmação, Google                                           | Conta única com o BMV (seção 5)                                           |
| Busca       | Postgres full-text + `unaccent` + `pg_trgm`                                                     | Como no BMV; filtros por modelo, motor, categoria, "resolvido"            |
| Editor rico | TipTap (ProseMirror), carregado só no painel e no editor do fórum                               | Conteúdo em JSON, HTML sanitizado gerado no servidor. Confirmar na Fase 2 |
| Imagens     | `sharp` no upload (WebP + AVIF, 3 larguras, sem EXIF), Supabase Storage, `<picture>`/`srcset`   | Não depende da otimização de imagens da Vercel (limite no plano gratuito) |
| E-mail      | IMAP com `imapflow` + `mailparser` (releases); SMTP para e-mails transacionais                  | Provedor do envio decidido na Fase 4 (seção 11)                           |
| IA          | SDK da Anthropic, modelo em `ANTHROPIC_MODEL_TRANSLATION`, structured outputs + Zod             | Modelo padrão e custo estimado na Fase 3                                  |
| Testes      | Vitest (unidade e integração com Postgres local), Playwright (desktop + Pixel 7) com axe        |                                                                           |
| Antispam    | Cloudflare Turnstile, campo armadilha, limites por usuário e por IP (hash com salt, como o BMV) | Fase 6                                                                    |

Dependências novas só com justificativa em `DECISOES.md` (hospedagem com recursos limitados).

## 4. Hospedagem e ambientes

### Decisão: Vercel + Supabase, como o BMV (aprovada em 28/11/2026)

O plano previa a Hostinger, mas o BMV não roda nela: roda na Vercel e no Supabase, e a Hostinger guarda só o DNS. Para manter "a mesma stack e as mesmas convenções", proponho o mesmo para o MBS.

| Opção                                  | Prós                                                                                                                            | Contras                                                                                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A. Vercel + Supabase (recomendada)** | Igual ao BMV (mesmo RUNBOOK, mesmos workflows); prévia automática por branch (staging); sem servidor para manter; começa grátis | Vercel Hobby é só para uso não comercial (anúncios ou patrocínio exigem o Pro, US$ 20/mês); limites do Supabase gratuito (500 MB de banco, 1 GB de arquivos) |
| B. Node.js na hospedagem da Hostinger  | Usa um plano que talvez já esteja pago                                                                                          | Deploy diferente do BMV, sem prévias por branch, limites de memória e processos de hospedagem compartilhada, Next 16 pouco testado nesse ambiente            |
| C. VPS da Hostinger (Docker)           | Controle total, custo fixo                                                                                                      | Atualizações, segurança e backups por nossa conta: trabalho contínuo para um projeto de uma pessoa                                                           |

Na opção A, a Hostinger continua com o **DNS** de `madebysweden.com.br` e com o **e-mail** (`releases@`, lido por IMAP, e talvez o envio por SMTP).

**Hostinger (respostas P1 e P2):** o plano é provavelmente o **Business**, que inclui e-mail (a caixa `releases@` ainda não foi criada). O site em madebysweden.com.br existe na Hostinger, mas **não tem nada publicado**: não há conteúdo, usuários nem endereços para migrar. O plano Business também roda Node.js, então a opção B é viável; a recomendação continua sendo a A, pelo alinhamento com o BMV. O Rafa aprovou a opção A em 28/11/2026.

### Ambientes

| Ambiente | Onde                                                                                                                         | Banco                                                    | Proteção                                          |
| -------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------- |
| Local    | `npm run dev`                                                                                                                | Postgres 16 local com o bootstrap dos papéis do Supabase | —                                                 |
| Staging  | Prévia da Vercel do branch `staging`, que acompanha a fase em revisão (D-54); domínio `staging.madebysweden.com.br` opcional | Projeto Supabase separado, só com dados fictícios        | Senha (Basic Auth no `proxy.ts`) e `noindex`      |
| Produção | Vercel, branch `main`, `madebysweden.com.br`                                                                                 | Supabase de produção (o do BMV)                          | Deploy em produção **só com autorização do Rafa** |

- O site inteiro fica `noindex` (e o `robots.txt` bloqueia tudo) enquanto `NEXT_PUBLIC_ALLOW_INDEXING` não for `true`. Isso já está no esqueleto.
- Migrations de produção por workflow manual, como o `db-migrate.yml` do BMV; o seed fictício nunca vai para produção.
- Build de produção que falha com configuração perigosa (modo de demonstração, login de teste, segredo faltando), como o `lib/env/production.ts` do BMV: feito na Fase 2 (D-52).
- Staging (Fase 2): `NEXT_PUBLIC_DEMO_MODE=true` (faixa "dados fictícios" e login de teste do painel), `STAGING_PASSWORD` (senha do site inteiro) e banco Supabase próprio com o seed. Passo a passo em `docs/STAGING.md`.
- Git: um branch por fase (`phase-0`, `phase-1`…), merge na `main` depois da aprovação.

## 5. Um app, e o que se compartilha com o BMV

**Um app só** para portal, fórum, peças, contas e painel. Dividir em vários apps duplicaria sessão, layout e deploy sem ganho. O fórum fica em **`madebysweden.com.br/forum`** (diretório, melhor para SEO; não há motivo técnico para subdomínio).

### Conta única (aprovada pelo Rafa em 28/11/2026)

**Decisão: o MBS usa o mesmo projeto Supabase do BMV.**

- Um só `auth.users` para os dois sites: a mesma pessoa tem um só cadastro (e-mail e senha ou Google). O BMV já liga o vendedor ao usuário por `sellers.auth_user_id`.
- O login vale por domínio (cookies não atravessam domínios): a pessoa entra em cada site com a mesma conta. Um login "de um clique" entre os sites (redirecionamento assinado) pode vir na Fase 7, se aprovado.
- **Isolamento:** todas as tabelas do MBS no schema `mbs`, com o registro de migrations próprio (`mbs.schema_migrations`). O schema `public` é do BMV: o MBS não cria nem altera nada nele. Um teste do MBS falha se uma migration do MBS citar `public.`.
- **Carros do BMV nos hubs:** o MBS lê os anúncios públicos com o papel `anon`, as mesmas regras (RLS e colunas liberadas) que protegem o site do BMV. Nenhuma linha de código do BMV muda. A leitura fica num adaptador (`src/lib/bmv/`) com teste de contrato.
- **Custo:** o plano gratuito do Supabase permite 2 projetos ativos. Projeto compartilhado de produção + um projeto de staging cabem nele; projetos separados exigiriam 3.

**O que muda no BMV, fora do código** (só com autorização): incluir `madebysweden.com.br` nas URLs de retorno do Supabase Auth e ajustar os modelos de e-mail do Auth para servir aos dois sites (ou o MBS manda os próprios e-mails, com link gerado pela API do Auth; decisão da Fase 4).

**Riscos e mitigação:** uma migration errada do MBS poderia afetar o BMV (schema próprio, teste que barra `public.` e revisão em staging antes); os limites do plano gratuito são divididos (o BMV usa pouco hoje: cerca de 30 anúncios); backup e restauração passam a envolver os dois sites (rotina de backup do schema `mbs` separada, Fase 9).

**Alternativa:** projetos separados. Isola totalmente, mas a conta única passa a exigir federação (um site como provedor de login do outro) e os carros do BMV passam a exigir um feed JSON no BMV, ou seja, código novo no BMV.

### Visual de família

O MBS parte dos tokens do BMV (já copiados no `globals.css` do esqueleto) e define na Fase 1 a própria paleta e tipografia, como marca-mãe. Menu global igual nos dois sites (Made by Sweden · Fórum · Buy My Volvo): no MBS, já no esqueleto; no BMV, só na Fase 7 e com autorização.

### Taxonomia de modelos

Os ids de modelo do MBS são **os mesmos do BMV** (`xc60`, `v40-cc`, `ex30`…), para que `/modelos/xc60` aponte para `buymyvolvo.com.br/volvo/xc60` sem tradução. Na Fase 2, os modelos, gerações e motores entram no banco do MBS a partir de uma cópia do `src/lib/taxonomy/data.ts` do BMV e passam a ser editáveis no painel (ficha, texto, gerações). Um script compara os ids com os do BMV para pegar divergências. Um pacote compartilhado da taxonomia seria o ideal, mas mexe no BMV: fica como sugestão (`OBSERVACOES-BMV.md`).

## 6. Estrutura de URLs

Português, minúsculas, sem acento, sem data no endereço. Endereço de conteúdo nunca quebra: mudou o slug ou o tipo, grava-se um redirecionamento 308 (tabela `redirects`).

| Área               | URL                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| Home               | `/`                                                                                                    |
| Notícias           | `/noticias`, `/noticias/<slug>`                                                                        |
| Matérias           | `/materias`, `/materias/<slug>`                                                                        |
| Guias técnicos     | `/guias`, `/guias/<slug>`                                                                              |
| Categorias         | `/categorias/<slug>` (ex.: `/categorias/eletricos-e-hibridos`)                                         |
| Tags               | `/tags/<slug>`                                                                                         |
| Autores            | `/autores/<apelido>`                                                                                   |
| Arquivo            | `/arquivo`, `/arquivo/<ano>/<mês>`                                                                     |
| Busca              | `/busca?q=` (`noindex, follow`)                                                                        |
| Modelos (hubs)     | `/modelos`, `/modelos/<modelo>` (ids do BMV)                                                           |
| Fórum              | `/forum`, `/forum/<categoria>`, `/forum/t/<slug>-<id>`, `/forum/novo`, `/forum/busca`                  |
| Peças e acessórios | `/pecas`, `/pecas/<slug>-<id>`, `/pecas/anunciar`                                                      |
| Perfil público     | `/u/<apelido>` (com a garagem)                                                                         |
| Conta              | `/entrar`, `/cadastro`, `/conta` (perfil, garagem, notificações, privacidade e dados), `/notificacoes` |
| Institucionais     | `/sobre`, `/contato`, `/privacidade`, `/termos`, `/regras-do-forum`, `/cookies`                        |
| Feeds e robôs      | `/feed.xml` (notícias e matérias), `/sitemap.xml`, `/robots.txt`                                       |
| Guia de estilo     | `/estilo` (Fase 1; `noindex`)                                                                          |
| Painel             | `/admin/...` (`noindex`)                                                                               |
| Tarefas            | `/api/cron/<job>` (com `CRON_SECRET`)                                                                  |

- O tópico leva o id no fim do slug, como o `short_id` do BMV: mudar o título ou mover o tópico de categoria não muda o endereço (o slug antigo redireciona).
- Os slugs de categoria do fórum não podem usar palavras reservadas (`t`, `novo`, `busca`).
- Links para o BMV: "Ver carros à venda" → `buymyvolvo.com.br/volvo/<modelo>`; "Anunciar meu Volvo" → `buymyvolvo.com.br/anunciar`.

## 7. Mapa do site e lista de páginas

```
Home
├── Notícias ─ notícia
├── Matérias ─ matéria
├── Guias ─ guia (sumário, aplicabilidade, última revisão)
├── Categorias ─ categoria · Tags ─ tag · Autores ─ autor · Arquivo · Busca
├── Modelos ─ hub do modelo (ficha, gerações, notícias, tópicos, carros do BMV)
├── Fórum
│   ├── Comunidade · Experiência por modelo · Técnico · Customização · Peças · Sobre o site
│   ├── categoria ─ tópico (discussão, pergunta com solução, projeto, evento)
│   ├── novo tópico · busca do fórum
├── Peças e acessórios ─ anúncio · anunciar
├── Perfil público (garagem, posts, reputação)
├── Conta: entrar · cadastro · confirmar e-mail · recuperar senha · perfil · garagem ·
│         notificações · privacidade e dados (exportar, excluir conta)
├── Institucionais: Sobre · Contato · Privacidade · Termos · Regras do fórum · Cookies
└── Painel /admin
    ├── Início (filas e alertas) · Posts (notícias, matérias, guias, páginas) · Mídia
    ├── Releases (revisão lado a lado) · Glossário · Categorias e tags · Modelos e gerações
    ├── Fórum (categorias, prefixos) · Moderação (denúncias, fila de aprovação, auditoria)
    ├── Peças · Usuários e papéis · Antispam (palavras, domínios) · Configurações · Tarefas e custos
```

| Página                   | Fase | Indexável                            |
| ------------------------ | ---- | ------------------------------------ |
| Home                     | 1–2  | sim                                  |
| Notícia, matéria, guia   | 2    | sim                                  |
| Listas e categorias      | 2    | sim                                  |
| Tags, autores, arquivo   | 2    | sim (tag com poucos posts: não)      |
| Busca                    | 2    | não                                  |
| Hub de modelo            | 2, 7 | sim                                  |
| Revisão de releases      | 3    | não (painel)                         |
| Conta e perfil           | 4    | perfil sim, conta não                |
| Fórum, categoria, tópico | 5    | sim (tópico pendente ou oculto: não) |
| Moderação                | 6    | não (painel)                         |
| Peças                    | 7    | anúncio ativo sim                    |
| Institucionais           | 2, 9 | sim (rascunho jurídico: não)         |

## 8. Fórum: estrutura inicial

Segue a arquitetura que o Rafa validou: **experiência de dono por modelo**, separada da **parte técnica por motor e plataforma**.

**O que define o modelo de um tópico é o dado, não o subfórum.** Cada tópico guarda modelo, geração, ano, motor e km (vindos da garagem). O hub `/modelos/xc60` e os filtros da busca usam esses campos. Assim, uma dúvida de motor no subfórum técnico "Híbridos" também aparece no hub do XC60, e os subfóruns podem ser juntados ou divididos no painel sem perder nada.

### Comunidade

Apresentações · Dia a dia e viagens · Encontros e eventos · Geral

### Experiência por modelo (proposta: 15 subfóruns em 4 famílias)

| Família             | Subfórum                                                       | Modelos (ids do BMV)                          |
| ------------------- | -------------------------------------------------------------- | --------------------------------------------- |
| **Clássicos**       | Amazon, PV, P1800, 140 e 164                                   | fora da taxonomia do BMV (entram no MBS)      |
|                     | 240 e 260                                                      | `240` (+ 260)                                 |
|                     | 740, 760, 940 e 960                                            | `740`, `760`, `940`, `960`                    |
|                     | 850, S70, V70 e C70 (1ª geração)                               | `850`, `s70`, `v70` (P80), `c70` (1ª)         |
| **Linha 2000–2018** | S40, V40 (perua), V50, C30 e C70 (2ª geração)                  | `s40`, `v40` (1ª), `v50`, `c30`, `c70` (2ª)   |
|                     | S60, V70, XC70 e S80                                           | `s60` (1ª e 2ª), `v70` (P2/P3), `xc70`, `s80` |
|                     | XC60 (1ª geração, 2009–2017)                                   | `xc60` (1ª)                                   |
|                     | XC90 (1ª geração, 2003–2014)                                   | `xc90` (1ª)                                   |
|                     | V40 e V40 Cross Country (2013–2019)                            | `v40` (2ª), `v40-cc`                          |
| **Linha atual**     | XC40                                                           | `xc40` (combustão e híbridos)                 |
|                     | XC60 (desde 2018)                                              | `xc60` (2ª)                                   |
|                     | XC90 (desde 2015)                                              | `xc90` (2ª)                                   |
|                     | S60, V60 e S90                                                 | `s60` (3ª), `v60`, `s90`                      |
| **Elétricos**       | EX30                                                           | `ex30`                                        |
|                     | EX40, EC40, EX90 e ES90 (inclui XC40 e C40 Recharge elétricos) | `ex40`, `ec40`, `c40`, `ex90`, `es90`         |

Aprovado pelo Rafa em 28/11/2026, sem o V90 (não foi vendido no Brasil). Os subfóruns continuam editáveis no painel.

### Técnico por motor e plataforma

Clássicos (redblock e afins) · **4 cilindros da era Ford** (2.0 Duratec B4204S3 do C30, S40 e V50; 1.6 turbo B4164T de 180 cv e 2.0 turbo B4204T7 de 240 cv da linha 2011–2015, com câmbio Powershift MPS6; D-91) · 5 e 6 cilindros · Drive-E (4 cilindros) · Híbridos (T8; o T6 híbrido não veio ao Brasil) · Elétricos · **Câmbio e tração** (Geartronic, Powershift, AWD) · Elétrica e eletrônica · Suspensão, freios e rodas

Ajustes do Rafa em 28/11/2026: Câmbio e tração aprovado, Híbridos só com o T8 e a área dos 4 cilindros da era Ford. Quais motores entram nessa área (o nome proposto cita Duratec e EcoBoost) se confirma na Fase 5, com a taxonomia.

### Demais áreas

Customização e projetos (inclui diários de projeto) · Peças e acessórios (seção 4.7 do plano) · Sobre o site (avisos e sugestões)

## 9. Modelo de dados (alto nível)

Todas as tabelas no schema `mbs`, com RLS ligada, `anon` com grants por coluna só no que é público, escritas só no servidor (convenções do BMV). Tipos de conteúdo e estados como `text` com `check`, como no BMV.

**Contas e comunidade**

- `profiles`: 1:1 com `auth.users`; apelido único, nome, cidade/UF, foto, bio, papel (`admin`, `editor`, `moderator`, `user`), reputação, nível, situação (ativo, suspenso, banido), entrada.
- `garage_vehicles`: modelo, geração, ano, motor, versão (texto), cor, km opcional, "tenho" ou "já tive", principal (aparece ao lado dos posts); `garage_photos`.
- `terms_acceptances` (termos, regras do fórum e privacidade, por versão), `email_preferences`, `notifications`, `email_outbox` (fila de envio, com resumo diário), `data_requests` (exportar e excluir conta).

**Taxonomia** (ids do BMV): `vehicle_models` (com texto do hub e ficha), `vehicle_generations`, `vehicle_engines`.

**Conteúdo**

- `posts`: tipo (`news`, `feature`, `guide`, `page`), estado (`draft`, `in_review`, `scheduled`, `published`, `archived`), slug, título, linha fina, corpo (JSON do editor, desenhado por um renderizador que só aceita os blocos conhecidos, D-37; mais o texto puro para a busca), imagem destacada, autor, datas (agendada, publicada, atualizada), SEO (título, descrição, imagem social), crédito e fonte, `is_press_release`, tópico do fórum vinculado; no guia, aplicabilidade e última revisão.
- `post_revisions` (histórico de versões), `categories`/`post_categories`, `tags`/`post_tags`, `post_models` (modelos relacionados).
- `media`: arquivo, larguras geradas, alt, crédito, link da fonte, quem enviou.
- `redirects`: endereço antigo → novo.

**Releases**

- `release_sources` (remetentes e padrões de assunto), `inbound_emails` (Message-ID único, situação, erro), `press_releases` (URL original única, texto original, tradução, imagens, post rascunho gerado, situação), `glossary_terms` (termo, tradução fixa ou "não traduzir", observação). Feito na Fase 3 (seção 18).

**Fórum**

- `forum_categories` (hierarquia, família, modelos ligados, nível mínimo para postar), `topics` (tipo: discussão, pergunta, projeto, evento; estado; fixado, fechado; solução; dados do carro: modelo, geração, ano, motor, km; data e local do evento; matéria vinculada; contadores), `forum_posts`, `post_edits` (histórico), `reactions` (curtir, útil), `subscriptions` (tópico ou categoria), `mentions`, `topic_prefixes`, `drafts`.

**Moderação e reputação**

- `reports`, `moderation_queue` (primeiros posts), `user_sanctions` (advertência, suspensão, banimento), `reputation_events`, `blocked_terms`, `blocked_domains`, `rate_limits` (hash de IP com salt), `audit_log` (append-only, como no BMV).

**Peças**

- `part_listings` (título, categoria, part number, estado, preço ou "a combinar", cidade/UF, contato, situação, expira em 60 dias), `part_listing_models` (compatibilidade por modelo e anos), `part_listing_photos`, `part_categories`.

**Operação**

- `app_settings`, `job_runs` e `job_locks` (como no BMV, com custo de IA por execução).

**Ecossistema**

- Carros do BMV: leitura dos anúncios públicos com o papel `anon` (seção 5). Nada é copiado para o schema `mbs`.

## 10. Tarefas agendadas

Mesmo padrão do BMV: rota `/api/cron/<job>` com `Authorization: Bearer <CRON_SECRET>`, trava em `job_locks`, registro em `job_runs`, ensaio sem gravar, idempotência.

| Tarefa                 | Frequência | Fase |
| ---------------------- | ---------- | ---- |
| `read-releases`        | 15 min     | 3    |
| `publish-scheduled`    | 5 a 15 min | 2    |
| `send-email-digests`   | diária     | 5    |
| `expire-part-listings` | diária     | 7    |
| `backup`               | diária     | 9    |

**Agendador:** a Vercel gratuita só roda cron 1 vez por dia. Como no BMV, quem chama as rotas é o **GitHub Actions**: o repositório `rafaelgobor911/madebysweden` é público, então as ~2.900 execuções por mês (a cada 15 minutos) não têm custo. Se um dia ele virar privado, o Supabase Cron (`pg_cron` + `pg_net`) assume.

Publicar agendado não depende só da tarefa: a página trata `scheduled` com data vencida como publicado, e a tarefa só confirma o estado e limpa o cache.

## 11. E-mail

- **Recebimento:** caixa `releases@madebysweden.com.br` na Hostinger, lida por IMAP (TLS, porta 993) pela tarefa `read-releases`. Credenciais só em variáveis de ambiente.
- **Formato dos releases (exemplo real em `fixtures/releases/`, anonimizado):** chegam de `Volvo Cars Global <mail@distribution.cision.com>` (distribuição da Cision), com o **texto completo** em texto puro e HTML, o link do original em `news.cision.com` e as fotos hospedadas em `mb.cision.com` (com variações de tamanho, como `_800x800ar.jpg`). O HTML traz um pixel de rastreamento e links que passam por um redirecionador: o pipeline nunca carrega o pixel e lê as imagens direto do `mb.cision.com`.
- **Envio:** confirmação de cadastro, recuperação de senha, notificações e resumo diário, aviso de rascunhos novos ao Rafa, expiração de anúncios. Opções: SMTP da Hostinger (já pago, mas com limite de envio por hora) ou um serviço transacional (Resend, Brevo; planos gratuitos de 3.000 a 9.000 por mês). Decisão na Fase 4, com o volume esperado.
- SPF, DKIM e DMARC configurados no DNS da Hostinger (Fase 8).

## 12. Imagens e uploads

- Upload pelo servidor, que confere tipo real, tamanho e cota do usuário, gira pela orientação, **remove EXIF e GPS** e grava WebP e AVIF em três larguras (como o BMV, que grava WebP em duas).
- Supabase Storage, bucket próprio do MBS; as páginas usam `<picture>` com `srcset` e `loading="lazy"`.
- Imagens de press releases: crédito "Foto: Volvo Cars / divulgação" e link para a fonte, gravados junto com a mídia.
- **Feito na Fase 2** (D-44): o navegador reduz a foto para até 2400 px antes de enviar; o servidor (`src/lib/media/process.ts`) gera AVIF e WebP em 480, 960 e 1600 px, sem metadados, e grava no bucket `mbs-media`. No desenvolvimento e nos testes, sem Supabase, as imagens ficam em `.data/media` e saem pela rota `/media/...`.

## 13. Busca

Postgres full-text com dicionário sem stemming para códigos (T8, B5254T, P3) + `unaccent` + trigram para erros de digitação, como no BMV. **Feito na Fase 2 para o portal** (D-47): configuração `mbs.pt_unaccent`, coluna `search_vector` gerada (título com peso maior que a linha fina e o texto) e semelhança de palavras (`<%`) do `pg_trgm`. Uma busca para conteúdo e outra para o fórum, com filtros (modelo, motor, categoria, resolvido). Meilisearch ou similar só se o Postgres não der conta.

## 14. Anúncios: preparados, desligados

Sem anúncios por enquanto (resposta P9). A ideia é ligar quando houver conteúdo e visitas. Para não refazer nada depois:

- **Fase 1:** o design system define os espaços de anúncio (formatos, onde aparecem e como se distinguem do conteúdo), desligados por padrão.
- **Fase 2:** o painel ganha a configuração para ligar os espaços, sem novo deploy.
- **Fase 8:** o banner de cookies já nasce com a categoria "publicidade" (como no BMV, que pede o consentimento de novo quando ela é ligada) e com a rota `ads.txt` pronta.
- **Ao ligar:** a Vercel passa para o plano Pro (US$ 20/mês), porque o gratuito é só para uso não comercial.

## 15. Segurança e LGPD

- RLS em todas as tabelas, leituras públicas como `anon`, escritas só no servidor; toda ação de admin e moderação no `audit_log`.
- Senhas e sessões com o Supabase Auth; papéis checados no servidor em toda página e ação (`requireRole()`), nunca só no layout.
- Dado pessoal mínimo; IP só em hash com salt; contato de anúncio de peça mostrado só a quem está logado (evita robôs de spam).
- Exportar meus dados, excluir minha conta (posts anonimizados como "usuário removido"), preferências de e-mail, consentimento de cookies antes de qualquer analytics.
- Textos jurídicos como rascunho para revisão de advogado, como no BMV.

## 16. Riscos e perguntas

### Riscos

| Risco                                                    | Mitigação                                                                                                               |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Fórum vazio no lançamento                                | Subfóruns enxutos, tópicos de boas-vindas, "Discuta no fórum" em cada matéria, chamadas no Instagram                    |
| E-mail de release só com resumo                          | Descartado: o exemplo real traz o texto completo. Se a Volvo mudar isso, ler a página pública do release ou colar à mão |
| Formato do e-mail da Volvo muda                          | Parser testado com fixtures reais; release que falha vira alerta e pode ser colado à mão                                |
| Banco compartilhado com o BMV                            | Schema próprio, teste que barra `public.`, staging antes de produção, backup separado                                   |
| Limites dos planos gratuitos (fotos do fórum no Storage) | Compressão e cota por usuário; acompanhar o uso; Supabase Pro (US$ 25/mês) quando passar de 1 GB                        |
| Vercel Hobby e uso comercial                             | Pro quando houver receita (anúncios, patrocínio), como já previsto no BMV                                               |
| Spam e moderação                                         | Fase 6 completa antes de abrir o cadastro ao público                                                                    |
| Supabase gratuito sem backup baixável                    | `pg_dump` diário do schema `mbs` e cópia do Storage (Fase 9), com restauração testada                                   |
| Next 16 diferente do que os modelos conhecem             | Ler `node_modules/next/dist/docs/` antes de usar cada API (regra no `CLAUDE.md`)                                        |

### Respostas do Rafa (28/11/2026)

| #   | Pergunta           | Resposta                                                                                                                       |
| --- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| P1  | Site atual         | Existe na Hostinger, sem nada publicado. Nada a migrar                                                                         |
| P2  | Plano da Hostinger | Provavelmente Business, com e-mail; a caixa `releases@` ainda não existe                                                       |
| P3  | Conta única        | Aprovada: mesmo projeto Supabase do BMV                                                                                        |
| P4  | Repositório        | `rafaelgobor911/madebysweden`, público                                                                                         |
| P5  | Logo               | Ainda não existe: a Fase 1 propõe um nome tipográfico provisório                                                               |
| P6  | Press releases     | Recebido: chega pela Cision (`mail@distribution.cision.com`) com o texto completo; exemplo anonimizado em `fixtures/releases/` |
| P7  | Fórum              | Estrutura aprovada sem o V90; técnico: Câmbio e tração, Híbridos só T8 e uma área dos 4 cilindros da era Ford                  |
| P8  | Chave da Anthropic | Chave própria para o MBS                                                                                                       |
| P9  | Receita            | Sem anúncios por enquanto, mas deixar preparado (seção 14)                                                                     |

### Fechamento da Fase 0 (28/11/2026)

- Hospedagem na Vercel aprovada (D-04).
- Acesso de envio ao GitHub resolvido; código em `rafaelgobor911/madebysweden`.
- E-mail de exemplo recebido e analisado (seção 11).
- Fase 0 aprovada; a Fase 1 começou.

## 17. Fase 2: portal e painel

**Dados.** Migration `supabase/migrations/20261129120000_mbs_content.sql`, aplicada por `npm run db:migrate` (local) ou pelo workflow "Banco: migrations" (staging e produção). Tabelas: `profiles`, `vehicle_models`, `vehicle_generations`, `media`, `categories`, `tags`, `posts`, `post_tags`, `post_models`, `post_revisions`, `redirects`, `app_settings`, `audit_log`, `job_locks`, `job_runs`. Os modelos começam com a taxonomia do BMV (`src/lib/taxonomy/bmv-data.ts`, cópia do `data.ts` dele) mais os clássicos (Amazon, PV, P1800, 140, 164, 260).

**Leitura pública.** `src/lib/content/queries.ts`: funções com `"use cache"` que leem como `anon` (D-38, D-39). Um post aparece quando está publicado ou agendado com a hora vencida (`mbs.post_is_public`), então o agendado entra no ar na hora mesmo se a tarefa atrasar. Endereço antigo de um post cai num redirecionamento (`redirects`).

**Painel (`/admin`).** Fora do grupo `(site)`, com layout próprio e `noindex`. Toda página e toda Server Action chamam `requireStaff(área)` (`src/lib/admin/auth.ts`); o layout sozinho não protege nada. Escritas em `src/lib/admin/posts.ts` e `catalog.ts`, sempre com registro no `audit_log`. Ao salvar, `updateTag("content")` limpa o cache das páginas públicas.

| Papel         | Pode abrir                                                 |
| ------------- | ---------------------------------------------------------- |
| Administrador | tudo, inclusive pessoas e papéis e configurações           |
| Editor        | início, posts e páginas, mídia, categorias e tags, modelos |
| Moderador     | início e moderação (Fase 6)                                |
| Usuário       | nada no painel                                             |

**Entrar.** Supabase Auth com Google ou link por e-mail (`/admin/entrar`, retorno em `/admin/auth/callback`). Quem está em `ADMIN_EMAILS` é sempre administrador; o perfil em `mbs.profiles` é criado no primeiro login (D-42, D-46). Login de teste só com modo de demonstração e fora da produção (D-43, D-52).

**Rotas de apoio.** `/feed.xml` (RSS das notícias, matérias e guias), `/sitemap.xml`, `/robots.txt`, `/opengraph-image`, `/api/cron/<job>` (tarefas, D-13), `/media/...` (imagens locais no desenvolvimento), `/admin/midia/upload` e `/admin/midia/lista` (painel).

**Testes.** Integração com Postgres de verdade (`TEST_DATABASE_URL`, recriado a cada execução de `npm test`): migrations, RLS, tarefas e posts do painel. O e2e recria o banco local com o seed antes de rodar e percorre o fluxo inteiro do Rafa: entrar, escrever, enviar imagem, publicar, ver no site; agendar e ver aparecer só na hora.

## 18. Fase 3: pipeline de press releases

```
caixa releases@ (Hostinger, IMAP, só leitura)
  └─ read-releases ─ fonte pelo remetente → leitura da Cision → mbs.inbound_emails + mbs.press_releases (pending)
       └─ translate-releases ─ Claude (glossário + listas do site) → fotos de mb.cision.com → post rascunho (press release)
            └─ aviso por e-mail (SMTP da mesma caixa) → revisão em /admin/releases/<id> → o editor publica
```

**Código.** `src/lib/releases/`: `parse.ts` (e-mail → release), `mailbox.ts` (IMAP), `ingest.ts` (read-releases), `translate.ts` (instruções e esquema da tradução), `draft.ts` (rascunho, fotos), `pipeline.ts` (translate-releases), `notify.ts` (aviso), `deps.ts` (tudo que vem do ambiente). `src/lib/ai/`: `claude.ts` (chamada estruturada), `cost.ts` (preços), `suggest.ts` (sugestões do editor). As tarefas ficam em `src/lib/jobs/index.ts`, chamadas por `/api/cron/<job>`.

**Variáveis.** `ANTHROPIC_API_KEY` (chave só do MBS, D-21), `ANTHROPIC_MODEL_TRANSLATION` (padrão `claude-haiku-5-5`) e `ANTHROPIC_MODEL_SUGGESTIONS` (padrão `claude-opus-5-5`), `RELEASES_MAIL_USER` e `RELEASES_MAIL_PASSWORD` (a caixa; IMAP e SMTP da Hostinger por padrão), `RELEASES_NOTIFY_TO` (padrão: `ADMIN_EMAILS`). Sem a caixa, a leitura não roda; sem a chave, os releases esperam na fila. Nada disso é obrigatório para o build.

**Segurança.** A caixa não é alterada; o e-mail bruto não é guardado; as imagens só vêm de `mb.cision.com`; o rascunho nunca é publicado pelo pipeline; tradução limitada a 2 por rodada e 30 por dia.

**Custo.** Cada release guarda os tokens e o custo estimado (US$); o painel mostra o total dos últimos 30 dias.

## 19. Fase 4: contas e conta única com o BMV

**Como funciona hoje (staging e, no lançamento, produção).** O login é o Supabase Auth. Em produção, o projeto é o mesmo do BMV (D-05), então o `auth.users` é um só: quem tem login no BMV entra no MBS com o mesmo e-mail e a mesma senha (ou link). O que cada site guarda sobre a pessoa fica em cada site: no MBS, `mbs.profiles` (apelido, nome, cidade, foto, garagem, aceites, preferências); no BMV, as tabelas dele (`public.sellers`). O MBS não lê nem grava nada do BMV.

| Situação                                             | O que acontece                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Pessoa nova se cadastra no MBS                       | O MBS cria o login (sem confirmar), o perfil e os aceites, e manda o e-mail de confirmação |
| Quem já tem login no BMV tenta se cadastrar no MBS   | Aviso de que a conta já existe; entra com a senha ou com o link de acesso                  |
| Quem tem login no BMV entra no MBS pela primeira vez | A tela de boas-vindas pede nome, apelido e o aceite dos termos e cria o perfil do MBS      |
| Esqueci a senha no MBS                               | O link do MBS troca a senha do login compartilhado: vale nos dois sites                    |
| Excluir conta no MBS                                 | Apaga os dados do MBS; o login continua (D-75)                                             |

**E-mails.** Todos os e-mails de conta do MBS são do MBS (D-72): o token vem da API de administração do Supabase e o link aponta para o próprio MBS. Os modelos de e-mail do projeto compartilhado (do BMV) não são usados nem alterados.

**O que muda no projeto do BMV (só com autorização do Rafa, no lançamento).** Apenas para o Google: incluir `https://madebysweden.com.br/conta/confirmar` e `https://madebysweden.com.br/admin/auth/callback` nas URLs de retorno do Supabase Auth. Nada no código do BMV.

**Depois (Fase 7, se aprovado).** Entrar uma vez e valer nos dois sites (redirecionamento assinado entre domínios); o BMV mostrar o "membro do MBS desde…" do vendedor; o MBS mostrar os carros que a pessoa anuncia no BMV.

**Código.** `src/lib/auth/` (interface única, Supabase e login local, D-73), `src/lib/members/` (regras, perfis, garagem, privacidade, limites, sessão), `src/lib/email/` (envio e modelos), páginas em `src/app/(site)/entrar`, `cadastro`, `senha`, `conta/*` e `u/[apelido]`.

## 20. Fase 5: fórum

**Dados.** `mbs.forum_sections` e `mbs.forum_categories` (áreas, com modelos ligados, "só a equipe abre tópicos" e ativa/desativada), `mbs.forum_topics` (tipo, estado, fixado, solução, carro do tópico, evento, matéria ligada, contadores, vetor de busca), `mbs.forum_posts` (respostas, citação), `mbs.forum_edits` (versão anterior de cada edição), `mbs.forum_reactions` (curtir e útil), `mbs.forum_subscriptions` (tópico ou área) e `mbs.notifications`. Imagens são `mbs.member_photos` do tipo `forum`. O anon lê áreas ativas, tópicos não ocultos, respostas visíveis e a contagem de reações; inscrições, notificações e histórico só pelo servidor (D-82).

**Como uma resposta anda.**

1. O editor (`src/components/forum/editor.tsx`) grava o JSON do TipTap num campo escondido e guarda o rascunho no navegador; imagens sobem antes, uma a uma, por `/forum/imagens` (redução no navegador, processamento sem metadados no servidor).
2. A Server Action (`src/app/(site)/forum/actions.ts`) confere o login, os termos aceitos e o limite por hora, e chama `src/lib/forum/write.ts`.
3. Numa transação: o texto é reconstruído só com os blocos permitidos (`body.ts`), as imagens que não são do autor caem, `@apelido` de membros reais vira link; a resposta é gravada, os contadores do tópico e da área são recalculados, quem segue o tópico e quem foi mencionado recebe uma notificação (uma por pessoa), e quem respondeu passa a seguir.
4. A página é atualizada no lugar (`refresh()`) e o formulário rola até a resposta.
5. A tarefa `send-notifications` (a cada 15 minutos) manda os e-mails: na hora para quem quer respostas e menções; o resumo diário a partir das 8h para quem prefere.

**Permissões.** Membro: abre tópicos (menos nas áreas da equipe), responde, edita e apaga o que é seu enquanto o tópico está aberto, reage ao que não é seu, marca a solução das próprias perguntas. Equipe (administrador, editor, moderador): tudo isso em qualquer post, mais fixar, fechar, mover e ocultar, com registro no `audit_log` (D-84). A moderação completa vem na Fase 6.

**Matéria ↔ tópico.** `ensureArticleTopic` (`src/lib/forum/articles.ts`) roda quando um post fica público (painel e tarefa de agendados): abre o tópico na área "Notícias e matérias", grava `posts.forum_topic_url` e `forum_topics.article_post_id` (D-85).

**Busca.** `listTopics` combina o vetor de busca do tópico (título, motor, texto), semelhança de trigramas no título e o texto das respostas; filtros por área, modelo, motor, tipo e resolvidas. Ordem por relevância quando há palavras; senão, fixados primeiro (na área) e última atividade.

**Páginas.** `/forum` (índice), `/forum/[area]`, `/forum/t/[slug]-[número]` (e `/editar`), `/forum/novo`, `/forum/busca`, `/conta/notificacoes`, `/admin/forum`. Todas leem na hora, dentro de `<Suspense>` (D-88).

## 21. Fase 6: moderação, anti-spam e reputação

**Dados.** `forum_topics.status` e `forum_posts.status` ganham "pending" (com `held_reason`: primeiro post, termo, denúncias). Tabelas novas: `mbs.reports` (denúncias), `mbs.member_sanctions` (advertência, suspensão, banimento), `mbs.reputation_events` (um evento por "útil" ou solução, de onde sai `profiles.reputation`), `mbs.blocked_terms` e `mbs.blocked_domains`. `notifications` ganha os tipos "approved" e "moderation" e o campo `message`. A configuração `forum_review_first_posts` fica em `app_settings`. Tudo só pelo servidor (RLS sem acesso para `anon`), menos `profiles.reputation`, que é pública.

**O caminho de um post (Fase 6).**

1. A Server Action confere o campo armadilha, a sanção, o limite de frequência (menor no primeiro nível) e, no primeiro post, o Turnstile.
2. `write.ts` pergunta a `standing.ts` onde o autor está (sanção, pontos, nível, permissões, se é membro novo) e passa o texto por `spam.ts` (termos, domínios, links e imagens permitidos no nível).
3. Recusado: a pessoa vê o motivo. Retido: entra como "pending", só o autor e a equipe veem, ninguém é avisado. Liberado: publica e avisa como na Fase 5.
4. Na fila (`/admin/moderacao` ou no próprio tópico), a equipe aprova (publica e avisa os seguidores e o autor), recusa ou oculta (com o motivo para o autor), restaura ou arquiva denúncias. Tudo no `audit_log`.

**Denúncias.** `reportContent` grava a denúncia; com 3 pessoas diferentes, o post vira "pending" (motivo: denúncias) até a decisão.

**Sanções.** `memberGate` recusa qualquer escrita (post, reação, denúncia) de quem está suspenso ou banido; a conta continua acessível (dados, exportar, excluir).

**Reputação.** `toggleReaction` ("útil") e `setSolution` gravam e removem eventos; `recomputeReputation` soma. Níveis e permissões em `levels.ts`.

**Textos legais.** `src/lib/legal/` (um arquivo por documento) e `LEGAL_VERSIONS`; página `mbs/legal.tsx`.

**Código.** `src/lib/forum/{standing,spam,levels,moderation}.ts`, `src/lib/security/turnstile.ts`, `src/components/security/`, `src/app/(site)/forum/denunciar`, `src/app/admin/(painel)/moderacao/`.

## 22. Fase 7: classificados de peças e carros do BMV

**Dados.** `mbs.part_categories` (10 categorias), `mbs.part_listings` (número a partir de 2300, contato, estado, `expires_at`, `expiry_warned_at`, busca em português) e `mbs.part_listing_models` (modelo e anos). As fotos ficam em `mbs.member_photos` (tipo "part", ligadas por `part_listing_id`). `reports` e `notifications` ganham o tipo "listing". Configurações `parts_days` e `parts_min_level` em `app_settings`. RLS: `anon` vê anúncios ativos e vendidos, sem as colunas de contato.

**O caminho de um anúncio.**

1. `/pecas/anunciar` (conta obrigatória) chama `sellerGate`: sanção, apresentação aprovada (D-100) e nível mínimo do painel (D-104). As fotos sobem antes, por `/pecas/fotos` (mesmo processamento do fórum).
2. `savePartAction` valida com `partSchema` (preço ou "a combinar", WhatsApp em E.164, anos), aplica o limite de 5 por dia e chama `createListing`, que passa o texto pelas listas do anti-spam: termo em revisão deixa o anúncio "aguardando a equipe".
3. No ar por `parts_days` dias. A tarefa `expire-parts` avisa o vendedor 7 dias antes (notificação "Classificados", que vai por e-mail na hora) e expira no fim. Renovar devolve ao ar.
4. Vendido, renovado ou excluído pelo vendedor (`partStatusAction`); removido pela equipe na moderação (`moderation.ts`, com aviso). Excluir apaga o anúncio e as fotos.

**Leituras.** `src/lib/parts/queries.ts`: lista com filtros (`asAnon`), anúncio (o dono e a equipe também veem os que estão fora do ar) e "Meus anúncios". O contato sai de `listingContact`, só para quem tem conta.

**Carros do BMV (D-102).** `src/lib/bmv/cars.ts` é o contrato: a consulta PostgREST (só colunas liberadas para `anon`), o formato de uma linha (Zod) e a conversão em cartão, no mesmo formato do BMV (título, anos, km, preço, local, foto de 640/1600 px, link para `/anuncio/<slug>`). `src/lib/bmv/client.ts` busca com `"use cache"` (15 minutos; falha, 1 minuto) e devolve `null` sem configuração ou com erro. `components/mbs/bmv-cars.tsx` desenha os carros ou os links. Testes: `cars.test.ts` (exemplo em `tests/fixtures/bmv/`) e `contract.test.ts` (ao vivo, com as variáveis).

**Código.** `src/lib/parts/{rules,queries,write}.ts`, `src/components/parts/part-form.tsx`, `src/app/(site)/pecas/` (lista, anúncio, anunciar, editar, fotos, actions), `src/app/(site)/conta/anuncios/`, `src/lib/bmv/`, `scripts/data/check-bmv-taxonomy.ts`.

## 23. Fase 8: SEO técnico, desempenho, acessibilidade e medição

**Auditoria.** `scripts/audit/lighthouse.ts` (`npm run audit:lighthouse`) roda o Lighthouse no celular (Moto G Power simulado, rede e CPU limitadas) 3 vezes em 9 páginas e guarda a mediana. Rode contra `npm run build` + `npm start` com `NEXT_PUBLIC_ALLOW_INDEXING=true`. Resultado da Fase 8 em `docs/AUDITORIA-FASE-8.md`.

**SEO.** Canônico em todas as páginas públicas (`alternatesFor`), Open Graph com imagem padrão (`openGraphFor`, `src/app/opengraph-image.tsx`), dados estruturados (Organization na home, NewsArticle/Article, DiscussionForumPosting e BreadcrumbList nos tópicos, Product/Offer nos anúncios), sitemap e robots. Metadados de páginas dinâmicas: streaming para pessoas, `<head>` para robôs (lista do Next em `html-bots`).

**Desempenho.** Páginas de conteúdo pré-renderizadas com cache (`"use cache"`); fórum e anúncios com casca estática e dados em streaming. O editor do fórum carrega sob demanda (`forum/lazy-editor.tsx`). Componentes de cliente não importam módulos que levem a validação de variáveis ao navegador (`mbs/callout.tsx` separado de `mbs/bits.tsx`). Ícones em `src/app/icon.tsx` e `apple-icon.tsx`.

**Medição.** `src/lib/analytics/consent.ts` (escolha no navegador, versão, sinais do Consent Mode) e `gtag.ts` (carrega o gtag.js só depois de permitido; painel e link de confirmação nunca). `components/analytics/analytics.tsx`: aviso e botão "Preferências de cookies" no rodapé, montados só com `NEXT_PUBLIC_GA_MEASUREMENT_ID`. O aviso vem no HTML do servidor; `CONSENT_PREPAINT` (script inline no layout do site) marca `<html data-consent="set">` antes da pintura e o CSS o esconde para quem já escolheu. Search Console por DNS ou por `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`.

**E-mail.** SPF, DKIM e DMARC no DNS da Hostinger (D-112; passo a passo em `STAGING.md`).

## 24. Fase 9: pré-lançamento e operação

**Produção.** O mesmo projeto do Supabase do BMV (D-05), só o schema `mbs`. As migrations e o bootstrap (`scripts/db/bootstrap.ts`, estrutura em `scripts/db/structure.ts`) rodam pelo workflow "Banco: migrations". O passo a passo do lançamento está em `docs/LANCAMENTO.md`; o dia a dia, em `docs/GUIA-OPERACAO.md`.

**Backups.** `scripts/db/backup.ts`: `pg_dump --schema=mbs` (formato custom, com as permissões que a RLS usa), os arquivos do bucket `mbs-media` e `manifest.json` (contagens e hash), num `.tar.gz` cifrado (`openssl enc -aes-256-cbc -pbkdf2`). Workflow `backup.yml` (cliente PostgreSQL 17, artefato de 30 dias). A restauração recria as extensões, confere hash e contagens e só sobrescreve com `--replace`.

**Erros.** `src/instrumentation.ts` → `lib/monitoring/report.ts` (conexão própria, nunca lança) → `mbs.error_events`. Página `/admin/erros` (área settings) e tarefa `report-errors` (`lib/monitoring/report-job.ts`).

**Disponibilidade.** `src/app/api/health/route.ts` e `.github/workflows/uptime.yml` (variável `MONITOR_URL`).

**Manutenção.** `src/lib/maintenance.ts` e o `proxy.ts` (`MAINTENANCE_MODE`).
