# Made by Sweden

Portal independente de entusiastas Volvo no Brasil ([madebysweden.com.br](https://madebysweden.com.br)): notícias, matérias, guias técnicos, hubs por modelo, fórum da comunidade e classificados de peças. Faz parte do mesmo ecossistema do [Buy My Volvo](https://buymyvolvo.com.br).

> Site independente, feito por entusiastas, sem vínculo com a Volvo Car Corporation ou com a Volvo Car Brasil.

## Status

Fase 1 (identidade visual e design system). Andamento em [`docs/PROGRESSO.md`](docs/PROGRESSO.md); visual em [`DESIGN.md`](DESIGN.md).

## Stack

Next.js 16 (App Router, TypeScript estrito), Tailwind CSS v4, Supabase (Postgres, Auth, Storage), Anthropic API, Vitest, Playwright, Vercel. A mesma do Buy My Volvo.

## Rodando localmente

Requisitos: Node.js 22+ e npm.

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Abra http://localhost:3000.

## Documentação

- [`docs/PLANO-MBS.md`](docs/PLANO-MBS.md): o plano, com as fases e as regras
- [`CLAUDE.md`](CLAUDE.md): convenções e comandos
- [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md): arquitetura, URLs, mapa do site, modelo de dados, riscos
- [`docs/DECISOES.md`](docs/DECISOES.md): decisões e motivos
- [`docs/PROGRESSO.md`](docs/PROGRESSO.md): situação de cada fase
- [`docs/OBSERVACOES-BMV.md`](docs/OBSERVACOES-BMV.md): pontos de atenção no Buy My Volvo

## Segredos

Nunca commite `.env*` (só o `.env.example`).
