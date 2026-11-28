# Made by Sweden — Plano de desenvolvimento para o Claude Code

> **Como usar (Rafa):** salve este arquivo no repositório do projeto como `docs/PLANO-MBS.md`. Na primeira sessão do Claude Code, envie:
> *"Leia docs/PLANO-MBS.md inteiro e execute somente a Fase 0."*
> Depois de revisar cada entrega, responda *"Aprovado, siga para a Fase N"* ou mande os ajustes.

---

## 1. Contexto

Você vai desenvolver o **Made by Sweden (MBS)** — madebysweden.com.br —, portal independente de entusiastas Volvo no Brasil, com notícias, matérias, guias técnicos e um fórum completo da comunidade. O dono do projeto é o Rafa, que também mantém o Instagram @madebysweden.br.

O Made by Sweden é o guarda-chuva de um ecossistema. Já existe o **Buy My Volvo (BMV)**, site de intermediação de venda de Volvo seminovos e usados (contato via WhatsApp, Instagram @buymyvolvo), desenvolvido no mesmo formato de fases. O BMV ainda está recebendo revisões, então trate-o como um sistema vivo: leia, aprenda com ele e integre, mas **não altere o código do BMV sem autorização explícita do Rafa**.

Público: donos, ex-donos e interessados em Volvo no Brasil — de quem restaura um 240 a quem acabou de comprar um EX30. A maior parte chega pelo celular, vinda do Instagram.

## 2. Objetivos do produto

1. **Portal de conteúdo:** notícias e matérias publicadas manualmente, mais press releases da Volvo Cars global traduzidos de forma semi-automática.
2. **Fórum completo da marca:** dia a dia com os carros, dúvidas de manutenção, modificações, eventos e classificados de peças.
3. **Hubs por modelo** que unem o ecossistema: notícias + discussões do fórum + carros à venda no BMV.
4. **Base técnica** que permita crescer (newsletter, guias, eventos) sem precisar refazer.

## 3. Identidade visual e regras de marca

Inspiração: a linguagem escandinava da Volvo Cars — minimalismo, muito espaço em branco, fotografia grande e de qualidade, tipografia limpa, hierarquia calma, poucos elementos por tela, cores sóbrias.

Regras obrigatórias:

- O site é **independente**. Não usar o logo da Volvo (Iron Mark), a wordmark, as fontes proprietárias (Volvo Novum / Volvo Broad) nem nada que faça o site parecer oficial. A identidade é própria: "Made by Sweden".
- Rodapé de todas as páginas: aviso de que o site é independente, feito por entusiastas, sem vínculo com a Volvo Car Corporation ou a Volvo Car Brasil, e que as marcas citadas pertencem aos seus titulares.
- Tipografia: fontes gratuitas (Google Fonts, servidas localmente) com caráter escandinavo, por exemplo Albert Sans ou Hanken Grotesk. Proponha duas opções na Fase 1.
- Paleta a validar na Fase 1: branco/off-white, grafite quase preto para texto, cinzas frios e uma única cor de acento (sugestão: azul-ardósia). Sem gradientes chamativos.
- Se o BMV já tiver tokens de design (cores, fontes, espaçamentos, componentes), parta deles: os sites do ecossistema devem parecer da mesma família, com o MBS como marca-mãe.
- Se o Rafa já tiver o logo do @madebysweden.br, use-o. Se não, crie um wordmark tipográfico provisório, sem elementos da Volvo.
- Imagens de press releases: sempre com crédito ("Foto: Volvo Cars / divulgação") e link para a fonte original.
- Mobile-first e acessibilidade WCAG 2.1 AA (contraste, foco visível, textos alternativos, navegação por teclado).

## 4. Escopo funcional

### 4.1 Portal

- **Home:** destaque principal, últimas notícias, matérias, discussões em alta no fórum, carros recentes no BMV, chamada para o Instagram.
- **Notícias** (curtas, factuais) e **Matérias** (editoriais, mais longas).
- **Categorias iniciais:** Lançamentos; Elétricos e Híbridos; Mercado Brasil; Tecnologia e Segurança; Clássicos; Manutenção e Guias; Comunidade e Eventos.
- Tags, páginas de autor, busca, arquivo, páginas institucionais (Sobre, Contato, Política de Privacidade, Termos de Uso, Regras do Fórum).
- **Guias técnicos:** formato de matéria com sumário, aplicabilidade (modelos/anos/motores) e data da última revisão. Primeiro guia previsto: o ERAD dos Volvo T8 e a troca preventiva do fluido.
- **Hubs por modelo** (`/modelos/xc60`, etc.): ficha resumida e gerações, notícias do modelo, tópicos do fórum e carros à venda no BMV.
- **Comentários:** em vez de um sistema próprio de comentários, cada matéria ganha um tópico vinculado no fórum ("Discuta no fórum"). Assim existe um só lugar para moderar.
- RSS das notícias e botões de compartilhamento (WhatsApp em primeiro lugar).

### 4.2 Painel administrativo

- Editor rico com imagens, galerias, embeds (YouTube, Instagram) e citações.
- Estados: rascunho, em revisão, agendado, publicado; histórico de versões.
- Campos de SEO (título, descrição, imagem social, slug), imagem destacada, crédito/fonte, modelos relacionados.
- Papéis: admin, editor, moderador, usuário.
- Biblioteca de mídia com otimização automática (WebP/AVIF e tamanhos responsivos).

### 4.3 Pipeline de press releases (semi-automático)

1. Uma caixa dedicada (ex.: `releases@madebysweden.com.br`, e-mail da Hostinger) recebe os press releases da Volvo Cars global. O Rafa vai configurar o encaminhamento a partir do e-mail onde recebe hoje.
2. Uma tarefa agendada (cron, a cada ~15 min) lê a caixa via IMAP, identifica os press releases (remetentes e padrões de assunto configuráveis) e extrai título, corpo, data, link original e imagens.
3. Deduplicação por Message-ID e pela URL original.
4. Tradução para pt-BR via API do Claude (chave da API Anthropic em `.env`, modelo configurável), com:
   - **glossário Volvo** editável no painel: nomes de modelos, motorizações e tecnologias não são traduzidos (ex.: "Pilot Assist", "Google built-in", "Drive-E", "Recharge"); termos técnicos com tradução fixa (ex.: "plug-in hybrid" → "híbrido plug-in");
   - tom jornalístico brasileiro, sem "tradutês"; unidades métricas; valores em moeda estrangeira mantidos na moeda original;
   - geração de título, linha fina, descrição de SEO, categorias, tags e modelos relacionados sugeridos.
5. O post entra como **rascunho** marcado "Press release". O pipeline **nunca publica sozinho**.
6. Tela de revisão com original e tradução lado a lado: editar, aprovar/publicar ou descartar.
7. Log de execuções, erros e custo aproximado de tokens; aviso por e-mail ao Rafa quando houver rascunhos novos.

A sugestão automática de tags/categorias/modelos via Claude também deve funcionar nos posts manuais e nos tópicos do fórum (o autor ou moderador aceita ou não).

### 4.4 Contas e perfis

- Cadastro com e-mail e senha (com confirmação por e-mail) e login com Google.
- **Conta única no ecossistema** (MBS + fórum + BMV) como objetivo de arquitetura. O lado do BMV só é mexido na fase prevista e com autorização.
- Perfil público: nome/apelido, cidade/UF, foto, bio, data de entrada, reputação, posts.
- **Minha garagem:** o usuário cadastra seus Volvo (modelo, ano, motor/versão, cor, km opcional, fotos, "tenho" ou "já tive"). A garagem aparece no perfil e ao lado dos posts (ex.: "XC60 T8 2022"), o que ajuda muito nas respostas técnicas.
- LGPD: consentimento, política de cookies, exportar meus dados, excluir minha conta, preferências de e-mail.

### 4.5 Fórum

Estrutura inicial (proposta, ajustável no painel). Ela segue a arquitetura que o Rafa já validou: **experiência de dono por modelo separada da parte técnica por motor/plataforma**.

- **Comunidade:** Apresentações; Dia a dia e viagens; Encontros e eventos; Geral.
- **Experiência por modelo:** subfóruns por modelo ou família de modelos (clássicos, linha antiga, linha atual e elétricos). Proponha o agrupamento na Fase 0.
- **Técnico por motor/plataforma:** Clássicos; 5 e 6 cilindros; Drive-E (4 cilindros); Híbridos (T6/T8); Elétricos; Elétrica e eletrônica; Suspensão, freios e rodas.
- **Customização e projetos:** inclui "diários de projeto" (build threads).
- **Classificados de peças e acessórios** (ver 4.7).
- **Sobre o site:** avisos e sugestões.

Funcionalidades:

- Tópicos e respostas com editor simples (formatação, imagens arrastadas, links, citação, menção @usuario) e rascunho automático.
- Tipos de tópico: discussão; pergunta técnica (com resposta marcada como **solução**); projeto (diário com atualizações); evento (data e local).
- Perguntas técnicas com campos opcionais de modelo, ano, motor e km, preenchidos a partir da garagem.
- Reações (curtir, útil), seguir tópico/categoria, notificações no site e por e-mail (instantâneas ou resumo diário, à escolha do usuário).
- Fixar, fechar, mover, dividir e mesclar tópicos; edição com histórico; prefixos/tags.
- Busca no fórum com filtros (modelo, motor, categoria, resolvido).
- Upload de imagens com compressão, limite por usuário e **remoção dos metadados EXIF** (inclusive localização).
- URLs amigáveis e páginas indexáveis: o tráfego orgânico de perguntas técnicas é o maior ativo de longo prazo de um fórum.

### 4.6 Moderação, anti-spam e reputação

- Denúncia de posts, fila de moderação e ações (ocultar, editar, advertir, suspender, banir) com registro de auditoria.
- Usuários novos: primeiros posts passam por aprovação, limite de links/imagens e limite de frequência.
- Anti-spam: Cloudflare Turnstile no cadastro e no primeiro post, honeypot, lista de palavras e domínios bloqueados, bloqueio de e-mails descartáveis.
- Reputação simples: pontos por "útil" e por solução aceita; níveis com nomes temáticos (proponha opções) que liberam permissões, como postar links ou anunciar peças.
- Regras do fórum publicadas e aceitas no cadastro.

### 4.7 Classificados

- **Carros ficam no BMV.** O MBS não terá anúncio de carros próprio. Os botões "Anunciar meu Volvo" e "Ver carros à venda" levam ao BMV, e os hubs de modelo exibem carros do BMV.
- **Peças e acessórios ficam no MBS**, em seção própria ligada ao fórum, com campos estruturados: título, categoria da peça, modelos/anos compatíveis, part number (opcional), estado (nova, usada, recondicionada), preço ou "a combinar", cidade/UF, fotos, contato (WhatsApp ou e-mail), status (ativo, vendido, expirado).
- Expiração automática em 60 dias, com aviso de renovação por e-mail.
- Busca com filtros (modelo, categoria, UF, faixa de preço).
- Aviso de que o site não intermedia nem garante negociações, com dicas de segurança.
- Para anunciar: conta com e-mail confirmado e, se definido, nível mínimo de reputação.

### 4.8 Integração do ecossistema

- Barra/menu global comum: Made by Sweden · Fórum · Buy My Volvo.
- Hubs de modelo e home consumindo os carros do BMV (API, feed ou leitura do banco — decidir na Fase 0 conforme a arquitetura do BMV).
- Conta única (ver 4.4).
- Visual consistente entre os sites.

### 4.9 SEO, desempenho e medição

- Sitemap XML (notícias, matérias, tópicos, modelos, anúncios ativos), robots.txt, canonical, Open Graph e cards sociais.
- Dados estruturados: NewsArticle/Article, DiscussionForumPosting, BreadcrumbList, Organization e Product nos anúncios de peças.
- Bons Core Web Vitals em 4G: imagens responsivas, lazy loading, cache de página para visitantes, CSS/JS enxutos.
- Analytics com consentimento (GA4 ou alternativa leve) e Google Search Console.
- E-mails transacionais com SPF, DKIM e DMARC configurados no domínio.

## 5. Stack e infraestrutura

- **Hospedagem:** Hostinger (o domínio madebysweden.com.br já está registrado lá). Na Fase 0, descubra o plano e os recursos disponíveis (PHP/Node, banco de dados, cron, SSH, Git, limites de memória e processos, e-mail IMAP/SMTP). Pergunte ao Rafa o que não conseguir verificar.
- **Regra principal: usar a mesma stack e as mesmas convenções do BMV**, salvo motivo técnico forte (por exemplo, necessidades do fórum que o BMV não tinha). Se propuser algo diferente, justifique com prós e contras na Fase 0 e espere aprovação.
- Ambientes: local, staging (protegido por senha) e produção. **Nada vai para produção sem autorização do Rafa.**
- Git com uma branch por fase; commits pequenos e descritivos.
- Segredos só em `.env`, nunca no repositório; manter `.env.example` atualizado.
- Backups automáticos de banco e uploads, com restauração testada antes do lançamento.
- Endereços: decidir na Fase 0 entre `madebysweden.com.br/forum` e `forum.madebysweden.com.br` (diretório costuma ser melhor para SEO; subdomínio pode ser necessário dependendo da stack). Confirmar também onde o BMV está publicado hoje.

## 6. Regras de trabalho para você (Claude Code)

1. Trabalhe **uma fase por vez**. Ao terminar, pare e entregue o relatório de fase (seção 8). Só avance com aprovação explícita do Rafa.
2. Comece cada sessão lendo este plano, o `CLAUDE.md` e o `docs/PROGRESSO.md`.
3. Mantenha atualizados: `CLAUDE.md` (convenções e comandos do projeto), `docs/PROGRESSO.md` (status por fase), `docs/DECISOES.md` (decisões e motivos) e `docs/ARQUITETURA.md`.
4. Detalhes técnicos: decida, registre em `DECISOES.md` e siga. Decisões de produto, de visual ou que afetem o BMV: pergunte antes.
5. O BMV é **somente leitura** até que uma fase peça integração e o Rafa autorize. Se encontrar algo no BMV que pareça bug ou que vá atrapalhar a integração, anote em `docs/OBSERVACOES-BMV.md` em vez de corrigir.
6. Interface toda em português do Brasil: datas dd/mm/aaaa, moeda R$, fuso America/Sao_Paulo.
7. Testes automatizados nas partes críticas (pipeline de releases, autenticação, permissões, moderação). Antes de entregar cada fase, rode os testes e confira as telas em largura de celular e de desktop.
8. Crie dados de exemplo realistas (seeds) para que o Rafa consiga revisar cada fase navegando no site.
9. Evite dependências pesadas: a hospedagem pode ter recursos limitados.

## 7. Fases

### Fase 0 — Reconhecimento, arquitetura e decisões
- Ler o BMV por completo: stack, estrutura, banco, autenticação, deploy, design tokens, convenções e o que está pendente.
- Levantar o ambiente Hostinger (seção 5).
- Propor: stack, arquitetura (um app ou vários; como usuários e dados serão compartilhados com o BMV), estrutura de URLs, modelo de dados de alto nível (posts, categorias, modelos Volvo, usuários, garagem, tópicos, respostas, anúncios, releases), deploy e staging.
- Mapa do site, agrupamento dos subfóruns por modelo e lista de páginas.
- Riscos e pontos em aberto, com perguntas objetivas para o Rafa.
- **Entrega:** `docs/ARQUITETURA.md`, `CLAUDE.md`, `docs/PROGRESSO.md` e o esqueleto do projeto rodando localmente, com layout vazio. Nenhuma funcionalidade ainda.

### Fase 1 — Identidade visual e design system
- Duas direções visuais (tipografia + paleta + exemplo de home) para o Rafa escolher; depois, o design system definitivo: tokens, grid e componentes (botões, cards de notícia, cards de tópico, badges de modelo, formulários, navegação, paginação, avisos, estados vazios e de erro).
- Layout base: cabeçalho com o menu global do ecossistema, rodapé com o aviso de independência, navegação mobile.
- Telas com dados fictícios: home, lista de notícias, matéria, hub de modelo, índice do fórum, tópico, anúncio de peça, perfil com garagem.
- **Entrega:** guia de estilo navegável (ex.: `/estilo`) + telas para aprovação.

### Fase 2 — Portal de conteúdo e painel
- Banco de dados, painel (4.2), notícias, matérias, guias, categorias, tags, autores, busca, hubs de modelo (com cadastro de modelos e gerações), páginas institucionais, RSS e compartilhamento.
- SEO básico das páginas de conteúdo (metadados, sitemap, dados estruturados de artigo).
- **Entrega:** o Rafa escreve, agenda e publica uma matéria completa com imagens e a vê no site.

### Fase 3 — Pipeline de press releases
- Tudo da seção 4.3: leitura IMAP, tradução, glossário editável, tela de revisão lado a lado, log e aviso por e-mail.
- Sugestão automática de tags/categorias/modelos também nos posts manuais.
- Testes com 3 a 5 press releases reais (encaminhados pelo Rafa ou salvos em `fixtures/`).
- **Entrega:** um release enviado para a caixa vira rascunho traduzido em até ~15 minutos, pronto para revisão.

### Fase 4 — Contas, perfis e garagem
- Seção 4.4 completa, com e-mails transacionais (confirmação, recuperação de senha).
- Projeto da conta única com o BMV documentado; implementação do lado do BMV só com autorização.
- **Entrega:** cadastro, login, perfil público, garagem e ferramentas de LGPD funcionando.

### Fase 5 — Fórum (núcleo)
- Categorias (4.5), tópicos, respostas, editor, imagens, menções, reações, solução, tipos de tópico, seguir, notificações, busca com filtros e vínculo matéria ↔ tópico.
- **Entrega:** fórum utilizável de ponta a ponta com dados de exemplo.

### Fase 6 — Moderação, anti-spam e reputação
- Seção 4.6 completa, com painel do moderador e registro de auditoria.
- **Entrega:** uma simulação de spam e denúncias tratada pelo painel.

### Fase 7 — Classificados de peças e integração com o BMV
- Seção 4.7 (peças) e 4.8 (carros do BMV nos hubs e na home, menu global, conta única se aprovada).
- **Entrega:** anúncio de peça do cadastro à expiração; hubs de modelo mostrando carros reais do BMV.

### Fase 8 — SEO técnico, desempenho, acessibilidade e medição
- Seção 4.9 e auditoria Lighthouse (mobile) com meta de 90+ em desempenho, acessibilidade e SEO nas páginas principais, com as correções necessárias.
- Analytics com consentimento, Search Console e e-mails com SPF/DKIM/DMARC.
- **Entrega:** relatório da auditoria com antes e depois.

### Fase 9 — Pré-lançamento e lançamento
- Conteúdo inicial: páginas institucionais, regras do fórum, tópicos de boas-vindas por categoria e primeiras matérias.
- Backups e restauração testados, monitoramento de erros e de disponibilidade, página de manutenção.
- Checklist de go-live revisado com o Rafa; publicação em produção só com o OK dele.
- **Entrega:** site no ar em madebysweden.com.br + guia curto de operação (publicar, revisar releases, moderar, fazer backup).

### Backlog pós-lançamento (não fazer agora)
Mensagens privadas; newsletter semanal automática; calendário de encontros; embeds e destaques do Instagram; PWA com notificações push; indicação de oficinas especializadas pela comunidade.

## 8. Relatório ao fim de cada fase

1. **O que foi feito** (curto)
2. **Como testar:** URLs, logins de teste e passo a passo
3. **O que mudou em relação ao plano** e por quê
4. **Decisões tomadas** (com referência ao `DECISOES.md`)
5. **Perguntas para o Rafa**
6. **Próxima fase:** o que vai acontecer
