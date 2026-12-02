# Progresso

| Fase | Escopo                                            | Situação                                                        |
| ---- | ------------------------------------------------- | --------------------------------------------------------------- |
| 0    | Reconhecimento, arquitetura e decisões            | aprovada em 28/11/2026                                          |
| 1    | Identidade visual e design system                 | aprovada em 28/11/2026                                          |
| 2    | Portal de conteúdo e painel                       | aprovada em 28/11/2026                                          |
| 3    | Pipeline de press releases                        | aprovada em 29/11/2026 (testes com releases reais em andamento) |
| 4    | Contas, perfis e garagem                          | aprovada em 29/11/2026                                          |
| 5    | Fórum (núcleo)                                    | aprovada em 29/11/2026                                          |
| 6    | Moderação, antispam e reputação                   | aprovada em 30/11/2026                                          |
| 7    | Classificados de peças e integração com o BMV     | aprovada em 30/11/2026                                          |
| 8    | SEO técnico, desempenho, acessibilidade e medição | aprovada em 30/11/2026                                          |
| 9    | Pré-lançamento e lançamento                       | aprovada; **no ar em madebysweden.com.br desde 01/12/2026**     |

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

### Fechamento (28/11/2026)

- [x] Hospedagem na Vercel aprovada (D-04).
- [x] Código no GitHub: `rafaelgobor911/madebysweden`, branch `phase-0`, com merge na `main`.
- [x] E-mail de exemplo de press release recebido, anonimizado e guardado em `fixtures/releases/` (D-24).
- [x] Fase 0 aprovada pelo Rafa.

## Fase 1 (branch `phase-1`)

### Etapa 1: duas direções visuais (entregue em 28/11/2026, aguardando a escolha)

- [x] **A. Fiorde** (Hanken Grotesk, azul-ardósia, cards suaves; continuidade com o BMV) e **B. Granito** (Albert Sans, verde-pinho, cantos retos, tipografia grande; editorial).
- [x] Cada uma com nome tipográfico provisório, paleta, amostra de tipografia e home de exemplo com o esqueleto do plano (destaque, notícias, matérias, fórum, carros do BMV, Instagram).
- [x] Páginas `/direcoes`, `/direcoes/a` e `/direcoes/b`; prévia publicada em https://claude.ai/artifact/ErEaykSAvLNNeh1qCeAja4.
- [x] `npm run check` e `npm run test:e2e` (18 testes, com axe nas três páginas novas, no desktop e no celular).

### Etapa 2: design system definitivo (entregue em 28/11/2026)

- [x] Escolha do Rafa: direção B (Granito), com tema escuro (D-29).
- [x] Tokens claro e escuro, Albert Sans servida pelo site, botão de tema (D-30).
- [x] Componentes: botões, campos com dica e erro, rótulos e selos (modelo, garagem, resolvido, situação), avatar, foto com crédito, cards de notícia, linha de tópico, post com reações e solução, caixa de resposta, anúncio de peça, carro do BMV, trilha, paginação, avisos, estados vazios e de erro, compartilhar (WhatsApp primeiro), espaços de anúncio desligados.
- [x] Layout base: barra do ecossistema, cabeçalho, menu do celular, rodapé com o aviso de independência.
- [x] Telas com dados fictícios: home, notícias, notícia de press release (com crédito e fonte), matéria, guia (sumário, aplicabilidade, revisão), modelos, hub do XC60, fórum, categoria, tópico resolvido, peças, anúncio de peça, perfil com garagem.
- [x] Guia de estilo em `/estilo` e `DESIGN.md`.
- [x] `/direcoes` removido.
- [x] `npm run check` e `npm run test:e2e`: 72 testes, com axe em todas as telas nos temas claro e escuro, no desktop e no celular.
- [x] Prévia publicada: https://claude.ai/artifact/ErEaykSAvLNNeh1qCeAja4 (com botão de tema).
- [x] Fase 1 aprovada pelo Rafa (28/11/2026), com merge na `main`.

## Fase 2 (branch `phase-2`)

### 2a: banco e portal público (28/11/2026)

- [x] Schema `mbs` (migration `20261129120000_mbs_content.sql`): perfis e papéis, modelos e gerações (taxonomia do BMV + clássicos), mídia, categorias, tags, posts (notícia, matéria, guia, página), relações com tags e modelos, histórico de versões, redirecionamentos, configurações, registro de auditoria (só acrescenta), travas e execuções de tarefas. RLS em tudo (D-38).
- [x] Ferramentas de banco `npm run db:*` com proteção contra o banco do BMV (D-36) e seed com conteúdo de exemplo (posts, agendados, rascunho, em revisão, 6 páginas institucionais).
- [x] Páginas públicas lendo do banco: home, notícias, matérias, guias, categorias, tags, autores, arquivo por mês, busca tolerante a erros (D-47), modelos e hub de cada modelo, Sobre, Contato, Privacidade, Termos, Cookies e Regras do fórum (rascunhos para advogado).
- [x] RSS (`/feed.xml`), sitemap, metadados, Open Graph, dados estruturados (organização, artigo, trilha), compartilhar.
- [x] Publicação agendada: tarefa `publish-scheduled` em `/api/cron/<job>`, chamada pelo GitHub Actions a cada 15 min (D-41, D-49).

### 2b: painel (28/11/2026)

- [x] Entrar com Google ou link por e-mail (Supabase Auth); login de teste para o e2e e o staging (D-42, D-43).
- [x] Início com contagens, próximas publicações, rascunhos e revisões.
- [x] Posts e páginas: lista com busca e filtros; editor rico (títulos, negrito, itálico, links, listas, citação, separador, imagem, galeria, YouTube, Instagram, desfazer); situações rascunho, em revisão, agendado e publicado; campos de SEO com contador; imagem destacada e para redes; crédito e fonte; press release; modelos e tags relacionados; destaque da home; histórico de versões com restauração (D-37, D-40).
- [x] Biblioteca de mídia: envio de várias imagens, texto alternativo, legenda, crédito e fonte; AVIF e WebP em três tamanhos, sem EXIF/GPS (D-44).
- [x] Categorias e tags; modelos (texto, motores, gerações e cadastro de modelos que não estão no BMV, D-56); pessoas e papéis; configurações (liga/desliga dos anúncios, D-20).
- [x] Painel no celular sem rolagem horizontal, com "Sair" visível.
- [x] Staging preparado no código: senha do site (D-12), faixa de dados fictícios, workflows de migrations e tarefas (D-49). Projeto na Vercel e Supabase de staging criados pelo Rafa (28/11/2026) (passo a passo em `docs/STAGING.md`; o build da Vercel monta o banco do staging sozinho, D-55).

### Testes

- [x] Unidade e integração (Vitest, com Postgres local): corpo do texto, datas, acesso e login de teste, agendamento, formulário do post, imagens, variáveis, migrations (nunca `public.`), RLS, tarefas, posts do painel (versões, redirecionamentos, auditoria, perfis simultâneos).
- [x] E2E (Playwright, desktop e celular, axe nos temas claro e escuro): todas as telas públicas; no painel, escrever, ilustrar e publicar uma matéria que aparece no site, agendar uma notícia que só aparece na hora marcada, acessibilidade de todas as telas do painel e layout do celular.

### Pendências conhecidas

- Endereço inexistente responde 404 com status 200 e `noindex` (D-48), Fase 8.
- Fórum e carros do BMV ainda fictícios na home e nos hubs (D-51), Fases 5 e 7.
- O pipeline de press releases (Fase 3) vai gravar rascunhos nas mesmas tabelas de posts.
- Script de conferência da taxonomia com o BMV (D-09) foi para a Fase 7, junto com o teste de contrato do adaptador dos carros (D-08).
- Avisos do Next em desenvolvimento sobre a navegação instantânea (`partialPrefetching`): as páginas de detalhe leem o endereço fora de `<Suspense>`, então a navegação para elas espera o servidor em vez de mostrar o esqueleto na hora. Funciona; otimização da Fase 8.

### Fechamento (28/11/2026)

- [x] Staging no ar (Vercel + Supabase de staging); o Rafa escreveu e publicou uma matéria com imagens e a viu no site.
- [x] Respostas: o editor publica direto; login com Google fica para a Fase 4; sem domínio próprio para o staging.
- [x] Fase 2 aprovada pelo Rafa, com merge na `main` (sem deploy de produção, D-53).

## Fase 3 (branch `phase-3`)

### Feito (29/11/2026)

- [x] Tabelas do pipeline (migration `20261130120000_mbs_releases.sql`): fontes, e-mails recebidos, press releases e glossário, sem acesso público. A fonte "Volvo Cars Global (Cision)" e os termos de exemplo do plano já vêm cadastrados.
- [x] Leitura da caixa `releases@` por IMAP, só para leitura (D-61): identifica a fonte pelo remetente (D-62), lê o release da Cision (título, subtítulos, parágrafos, link original, fotos em tamanho original, sem o texto institucional, D-63) e não repete e-mail (Message-ID) nem release (link original).
- [x] Tradução com o Claude (D-58, D-59): tom jornalístico brasileiro, glossário à risca, números e datas no padrão brasileiro, moeda original; título, linha fina, SEO, legendas, categoria, tags e modelos sugeridos, e observações para o revisor.
- [x] Rascunho de notícia marcado como press release, assinado pela fonte ("Volvo Cars Global", D-71), com as fotos importadas (crédito e link do original), nunca publicado (D-64, D-65).
- [x] Custo estimado por release e por rodada; aviso por e-mail dos rascunhos novos (D-60).
- [x] Tarefas `read-releases` e `translate-releases`, chamadas a cada 15 minutos junto com a publicação dos agendados, com novas tentativas e limite diário (D-66).
- [x] Painel: lista de releases com custo, registro das execuções e dos e-mails lidos, revisão lado a lado, descartar, voltar para a fila, "Traduzir agora", "Verificar a caixa agora", glossário e fontes (D-67).
- [x] Sugestão de categoria, tags e modelos no editor de posts (D-68).
- [x] Seed: o release real da Hexagon ligado à notícia já publicada e um e-mail ignorado de exemplo.

### Testes

- [x] Unidade: leitura do e-mail real da Cision, regras de fonte, imagens, texto puro; chamada ao Claude (novas tentativas, recusa, fallback só nos modelos que aceitam, cache); custo; aviso por e-mail; sugestões.
- [x] Integração (Postgres real, Claude simulado): leitura com ensaio, ignorados e repetidos; tradução que vira rascunho nunca publicado, com crédito, link e custo; recusa registrada sem repetir na hora; imagem que falha vai para as observações; sem chave, ensaio e limite diário não chamam o Claude.
- [x] E2E: lista e revisão lado a lado (desktop e celular, com axe), revisar e publicar um rascunho, descartar e trazer de volta, glossário, fontes.

### Pendências

- Testar com 3 a 5 releases reais: há um em `fixtures/` (Hexagon); faltam os outros que o Rafa vai mandar.
- Teste de verdade no staging: depende da caixa `releases@`, da chave da Anthropic e da senha da caixa na Vercel (passo a passo em `docs/STAGING.md`, seção "Fase 3").
- As tarefas agendadas do GitHub só rodam a partir da `main`: até o merge da Fase 3, a leitura e a tradução no staging são pelo botão "Verificar a caixa agora".

### Fechamento (29/11/2026)

- [x] Variáveis da Fase 3 configuradas pelo Rafa no staging (chave da Anthropic e caixa `releases@`).
- [x] Tradução trocada para o Claude Haiku 5.5, para testar o custo menor (D-59); notícias de releases assinadas por "Volvo Cars Global" (D-71).
- [x] Fase 3 aprovada pelo Rafa ("pode seguir em frente"), com merge na `main`. Os testes com releases reais seguem em paralelo: o Rafa manda mais releases; ajustes entram na Fase 4.

## Fase 4 (branch `phase-4`)

### Feito (29/11/2026)

- [x] Tabelas (migration `20261201120000_mbs_accounts.sql`): fotos de membros, garagem, aceites dos textos legais, preferências de e-mail, registro de e-mails enviados e limites de tentativa.
- [x] Cadastro com e-mail e senha e confirmação por e-mail; entrar com senha ou com link de acesso; esqueci a senha; sair. E-mails do próprio MBS (D-72); entrar com Google pronto, atrás de uma variável (D-80).
- [x] Conta única com o BMV desenhada e documentada (`ARQUITETURA.md`, seção 19): quem tem login no BMV entra no MBS com o mesmo login e completa o perfil nas boas-vindas. Nada mudou no BMV.
- [x] Perfil público (`/u/apelido`) lendo do banco: foto, cidade/UF, data de entrada, bio e garagem.
- [x] Editar perfil (com foto sem EXIF/GPS) e Minha garagem: carros que tem ou já teve, com versão, cor, quilometragem opcional, até 6 fotos por carro e o carro principal (D-77).
- [x] LGPD: aceite dos termos com versão e novo aceite quando o texto muda (D-78), preferências de e-mail, baixar meus dados (JSON) e excluir a conta (dados do MBS, D-75).
- [x] Cabeçalho com "Entrar" ou o nome de quem está logado; limites de tentativa com IP e e-mail só em hash (D-76).
- [x] Link de entrada do painel pelo e-mail próprio e só para a equipe (D-79).
- [x] Login local para desenvolvimento e testes (D-73).
- [x] Seed: membro de exemplo `marina.c`, com garagem.

### Testes

- [x] Unidade: regras de apelido, nome, senha e endereço de retorno; senha e sessão do login local; trava de produção com o e-mail de conta.
- [x] Integração: boas-vindas com aceites; novo aceite quando o texto muda; garagem (um principal, geração pelo ano, limite de fotos, troca do principal ao excluir); exportar e excluir com os arquivos; conta da equipe não se exclui.
- [x] E2E: telas de conta com axe (desktop e celular); cadastro, confirmação, sair, entrar e trocar a senha esquecida; avisos (apelido em uso, e-mail que já tem conta, senha curta); entrar pelo link e link usado duas vezes; perfil, garagem com foto e perfil público; preferências, baixar os dados e excluir a conta.

### Pendências

- Textos de Termos de uso e Política de privacidade ainda são só o aviso de rascunho: precisam do texto (para revisão de advogado) antes do lançamento.
- Reputação e atividade no perfil chegam com o fórum (Fases 5 e 6).

### Fechamento (29/11/2026)

- [x] Respostas do Rafa: caixa `nao-responda@` criada e configurada no staging (D-72); excluir conta sem apagar o login aprovado (D-75); Google só no lançamento (D-80).
- [x] Fase 4 aprovada pelo Rafa, com merge na `main`.

## Fase 5 (branch `phase-5`)

### Feito (29/11/2026)

- [x] Tabelas (migration `20261202120000_mbs_forum.sql`): seções, áreas, tópicos, respostas, histórico de edições, reações, inscrições e notificações (D-82).
- [x] Estrutura aprovada no banco: 5 seções e 33 áreas (com a nova "Notícias e matérias", D-85), editáveis no painel (`/admin/forum`).
- [x] Leitura: índice com movimento recente, área com filtros (tipo, resolvidas) e paginação, tópico com dados do carro, solução em destaque, citação, evento com data e local, matéria relacionada e "Mais nesta área"; busca com filtros (palavras, área, modelo, motor, tipo, resolvidas); hubs de modelo, home e perfil público com os tópicos reais.
- [x] Escrita: novo tópico (discussão, pergunta técnica, projeto, evento), com os dados do carro vindos da garagem; responder, citar, editar com histórico e apagar; editor simples com imagens (botão, arrastar, colar; sem EXIF/GPS; limite diário) e rascunho automático; menções `@apelido`; curtir e "útil"; marcar a solução (D-83, D-84).
- [x] Seguir tópico e área; notificações no site com contador no cabeçalho; e-mails na hora ou resumo diário (D-86).
- [x] Ferramentas da equipe: fixar, fechar, mover e ocultar, com registro na auditoria.
- [x] Matéria ↔ tópico: cada notícia, matéria e guia publicado ganha o seu tópico de discussão (D-85).
- [x] LGPD: imagens não usadas apagadas em 24 h, fórum incluído em "Baixar meus dados" (D-87).
- [x] SEO: tópicos e áreas no sitemap, canônica, dados estruturados `DiscussionForumPosting`, links de membros com `rel="ugc nofollow"`.
- [x] Seed: os tópicos de exemplo da Fase 1 agora no banco (ERAD resolvido, EX30, diário do 240, câmbio do S60, encontro em Curitiba), com respostas, reações e membros com garagem, além de um tópico para cada matéria publicada.

### Testes

- [x] Unidade: limpeza do texto (blocos, links, imagens, limites), menções, regras do formulário de tópico, datas do evento, permissões e endereços.
- [x] Integração: abrir tópico (carro, seguir, contadores, notificações de área e de menção), área só da equipe, imagens de outra pessoa descartadas, resposta com citação (uma notificação por pessoa), reações, solução, edição com histórico, fechar e ocultar (RLS), apagar resposta que era a solução, tópico da matéria, e-mails na hora e resumo diário, limpeza de imagens e áreas no painel.
- [x] E2E: busca com filtro, hub do modelo, perfil e guia ↔ tópico, visitante; fluxo completo com dois membros (pergunta com foto, curtida, resposta com menção, notificação, solução, citação, edição de título) e com a equipe (seguir área, aviso, fixar, fechar, mover, ocultar); áreas no painel; telas do fórum com axe nos temas claro e escuro.

### Pendências

- Moderação completa (denúncias, fila, primeiros posts, palavras bloqueadas), reputação e "dividir e mesclar tópicos": Fase 6.
- Prefixos/tags de tópico (plano 4.5) ficaram de fora: os filtros por tipo, modelo e motor cobrem a busca por enquanto.

### Fechamento (29/11/2026)

- [x] Respostas do Rafa: área "Notícias e matérias" aprovada (D-85); ao excluir a conta, tópicos e respostas ficam como arquivo, como "usuário removido" (D-87); motores da área "4 cilindros da era Ford" informados (2.0 Duratec do C30, 1.6 e 2.0 turbo com câmbio Powershift), para conferir os códigos; pode escrever os Termos de uso e a Política de privacidade.
- [x] Fase 5 aprovada pelo Rafa, com merge na `main`.

## Fase 6 (branch `phase-6`)

### Feito (29/11/2026)

- [x] Textos legais escritos (rascunhos para o advogado): Termos de uso, Política de privacidade, Regras do fórum e Política de cookies, no código e com versão (D-90). Regras aceitas no cadastro; quem já tem conta aceita a versão nova.
- [x] Área "4 cilindros da era Ford" com os códigos de motor e câmbio pesquisados (D-91).
- [x] Membros novos: o primeiro post passa pela equipe (configurável) e aparece como "aguardando aprovação" para o autor (D-92, D-93).
- [x] Denúncias de tópicos, respostas e perfis; post denunciado por 3 pessoas sai do ar até a decisão (D-96).
- [x] Painel de moderação: fila, denúncias, membros (histórico e sanções), bloqueios e decisões recentes; aprovar, recusar, ocultar e restaurar também no próprio tópico (D-99).
- [x] Sanções: advertência, suspensão e banimento, com aviso ao membro (site e e-mail) e "ocultar tudo" para contas de spam (D-97).
- [x] Anti-spam: Turnstile no cadastro e no primeiro post (D-95), campo armadilha, termos e domínios bloqueados, e-mails temporários recusados, limites de links, imagens e frequência por nível (D-98).
- [x] Reputação: pontos por "útil" e solução aceita, níveis com nomes temáticos (proposta) e permissões por nível; nível no post e no perfil (D-94).
- [x] Simulação no seed para tratar no painel: conta de spam com tópico retido, primeira resposta de uma novata, resposta grosseira com 2 denúncias e anúncio no meio de um tópico técnico retido por 3 denúncias.

### Testes

- [x] Unidade: níveis e permissões, termos e links (anti-spam), textos legais, Turnstile (desligado, aprovado, recusado, fora do ar), papéis com a área de moderação.
- [x] Integração: primeiro post retido e aprovado (com avisos), termos bloqueados e em revisão, links e imagens por nível, 3 denúncias retêm e arquivar devolve, ocultar e restaurar com aviso ao autor, suspensão, banimento com "ocultar tudo", revogação, equipe sem sanção, pontos de "útil" e de solução (e a devolução), e-mails temporários e domínios bloqueados.
- [x] E2E: a simulação do seed tratada pelo painel (aprovar, ocultar com motivo, recusar o anúncio, banir a conta de spam); denúncia de um membro, arquivamento e suspensão que bloqueia a resposta; e-mail temporário, campo armadilha e termo bloqueado; fluxo da Fase 5 com as aprovações; telas da moderação e textos legais com axe.

### Pendências

- Chaves do Turnstile no staging e na produção (passo a passo em `STAGING.md`).
- Dividir e mesclar tópicos e prefixos de tópico (plano 4.5) ficam para depois do lançamento, se fizerem falta.

### Fechamento (30/11/2026)

- [x] Respostas do Rafa: os nomes dos níveis ficam para depois (provisórios); a aprovação de membros novos é de um post, a apresentação (D-100); dados do responsável nos textos legais: Rafael Gobor, e-mail falecom@madebysweden.com.br, encarregado o próprio Rafa, foro de Curitiba (PR) (D-101).
- [x] Fase 6 aprovada pelo Rafa, com merge na `main`.

## Fase 7 (branch `phase-7`)

### Feito (30/11/2026)

- [x] Respostas da Fase 6: membro novo começa pela apresentação (D-100); responsável nos textos legais com o CPF fora do código (D-101).
- [x] Classificados de peças (D-103): anunciar com fotos, modelos e anos, preço ou "a combinar", contato por WhatsApp ou e-mail; busca com filtros (palavras ou part number, modelo, categoria, UF, estado da peça, faixa de preço); página do anúncio com dicas de segurança e aviso de que o site não intermedeia; contato só para quem tem conta.
- [x] Do cadastro à expiração: editar, marcar como vendido, renovar e excluir (na página do anúncio e em "Meus anúncios", `/conta/anuncios`); aviso por e-mail 7 dias antes e expiração automática (tarefa `expire-parts`).
- [x] Moderação: termos em revisão retêm o anúncio, 3 denúncias o tiram do ar, fila e denúncias no mesmo painel; quem pode anunciar e por quantos dias, no painel (D-104).
- [x] Peças nos hubs de modelo ("Peças para o XC90"), anúncios ativos no sitemap, dados estruturados `Product` (D-105) e anúncios na exportação de dados da conta.
- [x] Integração com o BMV (D-102): home e hubs de modelo mostram carros reais do Buy My Volvo (destacados primeiro), com foto, ano, km, preço e link para o anúncio; sem acesso ao BMV, só os links.
- [x] Conferência da taxonomia com o BMV: `npm run taxonomy:check` (D-106); hoje bate (32 modelos, 15 motores, 15 versões).
- [x] Seed: 9 anúncios de exemplo em todos os estados (no ar, vencendo em 5 dias, vendido, expirado e um retido por 3 denúncias).

### Testes

- [x] Unidade: regras dos anúncios (preço, WhatsApp, anos, endereços), contrato com o BMV (consulta, formato das linhas, foto, total), variáveis obrigatórias na produção.
- [x] Integração: formulário, quem pode anunciar (novo, nível do painel, equipe, suspenso), criar, editar, vender, renovar e excluir, contato invisível para `anon`, termo em revisão e aprovação, 3 denúncias e remoção com aviso, tarefa de expiração (avisa uma vez, expira uma vez).
- [x] E2E: visitante busca, filtra e não vê o contato; anúncio do cadastro à venda (apresentação, nível mínimo, foto, contato só para membro, denúncia, edição, "Meus anúncios", remoção pela equipe e exclusão); telas novas com axe nos dois temas; home e hub sem acesso ao BMV mostram os links.

### Pendências

- Variáveis do BMV (`BMV_SUPABASE_URL`, `BMV_SUPABASE_ANON_KEY`) e `LEGAL_CONTROLLER_DOCUMENT` na Vercel (passo a passo em `STAGING.md`). Sem as do BMV, o staging mostra só os links para o Buy My Volvo.
- Conta única entre os dois domínios (entrar no MBS já logado no BMV) depende de mudança no BMV (D-05, D-107): só com autorização.

### Fechamento (30/11/2026)

- [x] Respostas do Rafa: "quem pode anunciar" fica em qualquer membro com a apresentação aprovada (D-104, confirmada); a apresentação aprovada libera o fórum (D-100, confirmada); o CPF fica nos textos legais (D-101); o menu do ecossistema mora no MBS e o BMV não muda (D-107). As variáveis da Vercel ficam para quando o Rafa tiver acesso.
- [x] Fase 7 aprovada pelo Rafa, com merge na `main`.

## Fase 8 (branch `phase-8`)

### Feito (30/11/2026)

- [x] Auditoria Lighthouse no celular, antes e depois, em 9 páginas (relatório em `docs/AUDITORIA-FASE-8.md`; script `npm run audit:lighthouse`, D-111).
- [x] SEO (D-110): canônico em todas as páginas públicas, imagem padrão de compartilhamento quando a página não tem a sua, `BreadcrumbList` nos tópicos, guia de estilo fora dos buscadores; conferidos sitemap, robots e os dados estruturados do plano (Organization, NewsArticle/Article, DiscussionForumPosting, BreadcrumbList, Product).
- [x] Desempenho (D-109): o editor do fórum carrega só quando aparece; os formulários deixaram de levar a validação de variáveis ao navegador; ícone do site (provisório) no lugar do erro 404; páginas de notícia, matéria e guia bloqueantes de propósito (404 e redirecionamentos de verdade).
- [x] Acessibilidade: níveis de título corrigidos na lista de peças.
- [x] Estatísticas com consentimento (D-108): Google Analytics 4 só depois de "Permitir estatísticas", aviso de cookies, "Preferências de cookies" no rodapé, nada no painel; Política de cookies e de privacidade atualizadas.
- [x] Search Console (por DNS ou pela variável `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`) e SPF, DKIM e DMARC (D-112): passo a passo em `STAGING.md`.

### Pendências (do Rafa)

- Criar a propriedade do GA4 e pôr `NEXT_PUBLIC_GA_MEASUREMENT_ID` na Vercel (Production).
- Verificar o domínio no Search Console e enviar o sitemap depois do lançamento.
- SPF, DKIM e DMARC no DNS da Hostinger (não consigo ler o DNS daqui para conferir o que já existe).
- Da Fase 7: `BMV_SUPABASE_URL`, `BMV_SUPABASE_ANON_KEY` e `LEGAL_CONTROLLER_DOCUMENT` na Vercel.

### Fechamento (30/11/2026)

- [x] Respostas do Rafa: ID do Google Analytics 4 criado (`G-83D9V4TZHC`, vai em `NEXT_PUBLIC_GA_MEASUREMENT_ID`, só em Production); propriedade verificada no Search Console; variáveis da Fase 7 cadastradas na Vercel; ícone trocado pela sugestão dele, "MBS" amarelo sobre azul, as cores da bandeira da Suécia; SPF, DKIM e DMARC explicados em linguagem simples (passo a passo no guia de operação da Fase 9).
- [x] Fase 8 aprovada pelo Rafa, com merge na `main`.

## Fase 9 (branch `phase-9`)

### Feito (30/11/2026)

- [x] Conteúdo inicial para a produção sem nada fictício (D-113): `npm run db:bootstrap` cria as áreas do fórum, as páginas Sobre (texto novo) e Contato, as categorias e os modelos; idempotente, também no workflow de migrations e no build do staging.
- [x] Tópicos de boas-vindas fixados em cada área do fórum, assinados pela equipe (D-114); contas da equipe aparecem como "Equipe".
- [x] Backups diários cifrados do banco do MBS e das fotos, com restauração testada automaticamente (D-115): `npm run db:backup` / `db:restore` e o workflow "Banco: backup".
- [x] Erros do servidor no painel ("Erros") e resumo por e-mail para os administradores (D-116).
- [x] Monitor de disponibilidade a cada 15 minutos, com issue e e-mail quando o site cai (D-117).
- [x] Modo manutenção, com a página "Voltamos já" (D-118).
- [x] Checklist de lançamento (`docs/LANCAMENTO.md`) e guia de operação (`docs/GUIA-OPERACAO.md`), com SPF, DKIM e DMARC em linguagem simples.
- [x] Ícone do site com as cores da bandeira da Suécia; rodapé com Cookies (D-119).

### Testes

- [x] Unidade: erros (sem dados pessoais, agrupamento, notFound e redirecionamentos ignorados), modo manutenção, consentimento.
- [x] Integração: bootstrap num banco novo (estrutura completa, nada fictício, segunda execução sem efeito, edições do painel preservadas); backup do banco de testes restaurado num banco novo (todas as tabelas, permissões e fotos); erros agrupados e resumo por e-mail com intervalo.
- [x] Integração (pergunta do Rafa): o que um membro comum aprovado pode e não pode fazer (fórum todo menos Avisos; nunca o post dos outros nem as ferramentas e o painel da equipe; anunciar peças; links externos a partir de Amaciando).
- [x] E2E: `/api/health`, rodapé, página de erros do painel com axe.

### Pendências (para o lançamento, com o OK do Rafa)

- Os itens do `docs/LANCAMENTO.md` que dependem do Rafa: variáveis de produção, segredos do GitHub, domínio, SPF/DKIM/DMARC e a autorização para as URLs do login com Google no Supabase compartilhado.
- Primeiras matérias: escritas ou aprovadas pelo Rafa no painel (não invento conteúdo editorial).

### Verificação antes do lançamento (01/12/2026)

- [x] DNS do domínio conferido: SPF (um registro) e os 3 DKIM certos, e-mail na Hostinger, verificação do Search Console presente. **DMARC falhava porque havia dois registros `_dmarc`**: apagar o `v=DMARC1; p=none` e manter o que tem `rua=`.
- [x] O domínio ainda aponta para a hospedagem da Hostinger (dois `A` no `@` e o `www` na CDN dela): troca no dia do lançamento (LANCAMENTO.md, 2.3).
- [x] CI da `main` falhava desde a Fase 4 por configuração (o build do CI saía sem o modo de demonstração, de que o login de teste depende); corrigido no `ci.yml` (D-120). A suíte inteira passa contra o build de produção: 144 testes.
- [ ] Segredos do GitHub que faltam: `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `BACKUP_PASSPHRASE` (como conseguir cada um: LANCAMENTO.md, seção 1).
- [x] Respostas do Rafa (01/12/2026): login com Google na produção, como no BMV (autoriza incluir os endereços do MBS nas Redirect URLs do Supabase compartilhado, D-80); texto da página Sobre aprovado; quase todos os itens da seção 1 do LANCAMENTO.md feitos; falta o Turnstile. Lançamento previsto para hoje.
- [x] Fase 9 aprovada para o lançamento, com merge na `main` (sem deploy: o `vercel.json` ainda segura a `main`).

## Lançamento (01 e 02/12/2026)

- [x] "Pode lançar" do Rafa (01/12/2026).
- [x] Workflow **Banco: migrations** na produção: 8 migrations e o bootstrap (+38 modelos, +7 categorias, +33 áreas do fórum, +2 páginas, +32 tópicos de boas-vindas). O segredo precisou do endereço do **Session pooler** (o direto `db.xxxx.supabase.co` só tem IPv6 e não abre no GitHub); a validação agora explica isso.
- [x] `main` publicada pela Vercel (D-121). Dois builds caíram por um `BMV_SUPABASE_URL` malformado; a mensagem do erro agora diz o formato certo.
- [x] Domínio: o Rafa chegou a trocar os nameservers para a Vercel, o que apagou os registros de e-mail (MX, SPF, DKIM, DMARC) e a verificação do Google; voltou para a Hostinger. Para o `A` do `@` poder ser trocado, foi preciso **desligar a CDN da Hostinger**, que também publicava dois `AAAA` (IPv6) para a hospedagem antiga. Estado final na Hostinger: `A @ 216.198.79.1`, `www` em `CNAME` para a Vercel, e-mail intacto. Lição registrada no `LANCAMENTO.md`, passo 3.
- [x] Conferido no ar: cadeado (Let's Encrypt), `/api/health` com o banco, home, fórum, peças, Sobre, painel, sitemap (116 endereços), RSS, botão "Entrar com Google", `www` redirecionando com 308, `NEXT_PUBLIC_ALLOW_INDEXING` ligada (robots.txt libera o site e aponta o sitemap).
- [x] Carros do BMV: a consulta dava 404 porque o `BMV_SUPABASE_URL` apontava para outro endereço; o Rafa corrigiu. O código agora guarda só a origem dos endereços do Supabase, o log mostra o host consultado e uma falha nunca fica gravada numa página pré-montada (D-122).
- [x] GitHub: variáveis `SITE_URL`, `MONITOR_URL` e `BACKUP_ENABLED` criadas pelo Rafa (tarefas a cada 15 minutos, monitor de disponibilidade e backup diário ligados).
- [x] Primeiro backup à mão: **falhou** porque a senha do banco tem um `@`, e o `pg_dump` leu parte dela como nome do servidor e a imprimiu no log público do Actions. O log precisa ser apagado pelo Rafa (Actions → a execução → "Delete all logs"); a conexão agora vai por variáveis do libpq, nunca pelo endereço, e os erros escondem a senha (D-123). Trocar a senha fica a critério do Rafa, coordenado com o BMV (é a mesma).
- [x] Conferência das variáveis: o banco era o projeto do BMV, mas o login, as fotos e a consulta dos carros apontavam para outro projeto do Supabase (o do staging); o Rafa trocou `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `BMV_SUPABASE_*` e as do GitHub pelas do projeto do BMV. O `CRON_SECRET` do GitHub era diferente do da Vercel (tarefas com 401); valor novo nos dois.
- [x] Backup de novo: 43 tabelas, cifrado, e **restaurado num banco descartável dentro do próprio workflow** (hash e contagem de cada tabela conferidos). O teste roda em todo backup; o log público só mostra o resumo.
- [x] Tarefas agendadas rodando com o `CRON_SECRET` novo.
- [x] Login e carros do BMV: as duas variáveis da chave pública (`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `BMV_SUPABASE_ANON_KEY`) tinham um valor que o Supabase recusava (401); trocadas pela chave publicável do projeto do BMV. O código aceita as duas formas de chave (D-122).
- [ ] Conta de teste: cadastro, e-mail de confirmação, apresentação aprovada no painel, depois excluída.
- [ ] Rafa: sitemap no Search Console; aviso de cookies e Google Analytics em Tempo real.
- [ ] Em 2 a 4 semanas sem falhas no DMARC: `p=quarantine`.

## Depois do lançamento (02/12/2026)

- [x] Site testado pelo Rafa.
- [x] Papéis no painel (D-124): o perfil de quem está em `ADMIN_EMAILS` passa a ser de administrador no primeiro acesso; em "Pessoas e papéis", o papel se troca na própria linha, com busca. Testes: integração (sincronização, busca, troca) e e2e (troca na linha, acessibilidade, celular).
- [x] Arquivo inicial de notícias (D-125): 5 releases da Volvo Car Brasil (ES90, inovações de segurança, proteção igual para mulheres e homens, Safety Centre, Eletropostos) em `content/press/2026-volvo-car-brasil/`, publicados na produção em 02/12/2026 com as datas originais pelo workflow "Conteúdo: importar releases" (conferidos no ar: datas, fotos com crédito, link da fonte, home e RSS). Testes: unidade (os 5 arquivos, blocos, links, campos obrigatórios) e integração (num banco novo como a produção: datas, crédito, fonte, tópico no fórum, segunda execução sem efeito).
- [x] Chave secreta do Supabase no GitHub: a primeira importação falhou com uma chave que não era a secreta; o Rafa trocou pela `sb_secret_`. A checagem do backup agora olha o tipo da chave (`keyKind`), e não a quantidade de buckets (um projeto sem foto nenhuma não tem bucket). Backup com as fotos (8 arquivos) e restauração de teste conferidos.
- [x] Envio de imagens no painel: a chave secreta da Vercel era a antiga (o projeto não aceita mais as chaves legadas); o Rafa trocou pela `sb_secret_`. Erros de envio agora vão para o painel → Erros, e o build de produção recusa uma chave pública no lugar da secreta. Imagem inserida e cadastro testados pelo Rafa.
- [x] BMV fora do ar (02/12/2026): as páginas que leem o banco davam erro de servidor depois da troca da senha do banco; o `DATABASE_URL` do BMV ficou com a senha antiga. O Rafa atualizou na Vercel do BMV e fez redeploy; conferido no ar (home, modelo, sitemap). Passo a passo para a próxima troca no `GUIA-OPERACAO.md`, "Trocar a senha do banco".
