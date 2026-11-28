# Progresso

| Fase | Escopo                                            | Situação                                     |
| ---- | ------------------------------------------------- | -------------------------------------------- |
| 0    | Reconhecimento, arquitetura e decisões            | entregue em 28/11/2026, aguardando aprovação |
| 1    | Identidade visual e design system                 | —                                            |
| 2    | Portal de conteúdo e painel                       | —                                            |
| 3    | Pipeline de press releases                        | —                                            |
| 4    | Contas, perfis e garagem                          | —                                            |
| 5    | Fórum (núcleo)                                    | —                                            |
| 6    | Moderação, antispam e reputação                   | —                                            |
| 7    | Classificados de peças e integração com o BMV     | —                                            |
| 8    | SEO técnico, desempenho, acessibilidade e medição | —                                            |
| 9    | Pré-lançamento e lançamento                       | —                                            |

## Fase 0 (branch `phase-0`)

### Feito

- [x] Leitura completa do BMV (somente leitura): stack, banco, autenticação, deploy, design, convenções e pendências. Resumo em `ARQUITETURA.md`, seção 2; pontos de atenção em `OBSERVACOES-BMV.md`.
- [ ] Levantamento da Hostinger: **não foi possível** (a rede da sessão não alcança a Hostinger e não há acesso ao hPanel). Perguntas P1 e P2.
- [x] Proposta de stack, hospedagem, ambientes, app único, conta única e integração com o BMV.
- [x] Estrutura de URLs, mapa do site, lista de páginas e agrupamento dos subfóruns.
- [x] Modelo de dados de alto nível.
- [x] Riscos e perguntas.
- [x] `CLAUDE.md`, `docs/ARQUITETURA.md`, `docs/DECISOES.md`, `docs/PROGRESSO.md`, `docs/OBSERVACOES-BMV.md`.
- [x] Esqueleto rodando: Next.js com layout vazio (cabeçalho com o menu do ecossistema, rodapé com o aviso de independência), `noindex` até o lançamento, validação de variáveis de ambiente, CI.
- [x] `npm run check` (format, lint, tipos, 6 testes de unidade, build) e `npm run test:e2e` (10 testes: 5 no desktop e 5 no celular, com axe WCAG 2.1 AA).

- [x] Prévia publicada para revisão sem terminal: https://claude.ai/artifact/ErEaykSAvLNNeh1qCeAja4 (gerada por `npm run preview:export`).
- [x] Arquitetura publicada como página para leitura no celular: https://claude.ai/artifact/SgWco8TUB59TwDeTUVChdx (versão de `docs/ARQUITETURA.md` e `docs/DECISOES.md`).

### Respostas do Rafa (28/11/2026)

- [x] P1–P9 respondidas e incorporadas (`ARQUITETURA.md`, seção 16; `DECISOES.md`, D-04 a D-23).

### Pendências

- OK explícito para hospedar na Vercel (D-04).
- Permissão de envio para `rafaelgobor911/madebysweden`: a conta do GitHub ligada ao Claude não tem acesso de escrita. Até resolver, o código só existe nesta sessão.
- E-mail de exemplo de press release (antes da Fase 3).
- Aprovação da Fase 0.
