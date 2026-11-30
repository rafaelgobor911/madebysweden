# Design System: Made by Sweden

Direção **Granito**, escolhida pelo Rafa em 28/11/2026, com tema claro e escuro. Os tokens estão em `src/app/globals.css`, e o guia navegável fica em `/estilo`. Mudou cor, tipo ou componente? Atualize os três.

## Ideia

Uma revista nórdica de entusiastas: branco puro, quase preto, tipografia grande, cantos retos e uma única cor, o verde-pinho. O MBS é a marca-mãe do ecossistema. O Buy My Volvo usa os mesmos neutros frios com o azul dele; o MBS tem voz própria com o verde.

O site fica longe de três mundos: o portal de classificados (banners, selos piscando), o site oficial de montadora (nada de logo, fonte ou visual da Volvo) e a startup genérica (gradientes, sombras, brilho).

## Cores

| Token                | Claro                    | Escuro                   | Uso                                                     |
| -------------------- | ------------------------ | ------------------------ | ------------------------------------------------------- |
| `--background`       | `oklch(1 0 0)`           | `oklch(0.165 0.006 250)` | Fundo da página                                         |
| `--foreground`       | `oklch(0.17 0.006 250)`  | `oklch(0.955 0.003 250)` | Texto, títulos, bordas fortes de 2px                    |
| `--muted-foreground` | `oklch(0.46 0.01 250)`   | `oklch(0.74 0.008 250)`  | Metadados e legendas                                    |
| `--granite`          | `oklch(0.955 0.003 250)` | `oklch(0.235 0.006 250)` | Lugar da foto, faixas, selo de garagem, hover           |
| `--border`           | `oklch(0.88 0.004 250)`  | branco a 12%             | Divisórias de 1px                                       |
| `--primary`          | `oklch(0.42 0.06 170)`   | `oklch(0.76 0.08 170)`   | Verde-pinho: links, ação principal, rótulos, resolvido  |
| `--pine-soft`        | `oklch(0.95 0.02 170)`   | `oklch(0.28 0.035 170)`  | Fundo do selo Resolvido e da solução aceita             |
| `--pine`             | `oklch(0.42 0.06 170)`   | `oklch(0.36 0.055 170)`  | A única superfície grande colorida (faixa do Instagram) |
| `--ink`              | `oklch(0.17 0.006 250)`  | `oklch(0.115 0.005 250)` | Barra do ecossistema e rodapé                           |
| `--warning-soft`     | âmbar suave              | âmbar escuro             | Só avisos de segurança (dicas de negociação)            |
| `--destructive`      | vermelho                 | vermelho claro           | Só erros e ações destrutivas                            |

**Regras:** um acento só. Superfícies grandes são neutras (a faixa do Instagram é a exceção). Âmbar e vermelho nunca para destaque ou promoção. Todo texto passa no WCAG 2.1 AA nos dois temas.

## Tipografia

Uma família: **Albert Sans** (Google Fonts, servida pelo site via `next/font`), pesos 400, 500, 700 e 800.

| Papel    | Classe                           | Especificação                                                        |
| -------- | -------------------------------- | -------------------------------------------------------------------- |
| Display  | `text-display`                   | 800, 36→76px, entrelinha 1,02, −0,04em (destaque da home)            |
| Headline | `text-headline`                  | 800, 32→52px, títulos de página                                      |
| Title    | `text-title`                     | 800, 24→30px, títulos de seção                                       |
| Heading  | `text-heading`                   | 700, 18px, títulos de card e de tópico                               |
| Lead     | `text-lead`                      | 400, 19px, linha fina                                                |
| Texto    | base                             | 400, 16px; 17px com entrelinha 1,7 em matérias e posts (`prose-mbs`) |
| Meta     | `text-meta`                      | 400, 14px                                                            |
| Rótulo   | `text-label font-bold uppercase` | 700, 12px, +8% de espaçamento (categoria, tipo)                      |

Títulos com `text-wrap: balance`; parágrafos com `pretty`. Números que se alinham usam `tabular-nums`.

## Layout

- Contêiner de 76rem; margem lateral de 16px no celular e 32px a partir de 640px.
- Pontos de quebra: 640px e 1024px (navegação completa no cabeçalho a partir de 1024px).
- Escala de 4px. Seções de 48px de respiro, abertas por uma linha de 1px.
- **Cantos retos em tudo** (`--radius: 0`); só o avatar é redondo.
- **Sem sombras.** Profundidade por tom (granito) e por linha. Bordas de 2px em quase preto marcam o que é forte: cabeçalho, botão secundário, ficha técnica, caixa de resposta.
- No celular, todo alvo de toque tem pelo menos 44px.

## Componentes (em `src/components/`)

- `site/`: barra do ecossistema, cabeçalho (nome tipográfico, navegação, busca, tema, entrar, menu do celular com `<details>`), rodapé com o aviso de independência, alternância de tema.
- `ui/`: botão (padrão verde, contorno de 2px, secundário granito, fantasma, destrutivo (vermelho claro; cheio ao passar o mouse, para manter o contraste), link; 36/44/48px), campos de 44px com dica e erro ligados ao campo (`Field`).
- `mbs/bits.tsx`: foto (com o nome do modelo enquanto não há imagem) e legenda com crédito, rótulo, selos (modelo, garagem, resolvido, situação), avatar, título de seção, link de ação, trilha, paginação, avisos (informação, sucesso, atenção, erro), estado vazio e espaço de anúncio.
- `mbs/story.tsx`: destaque da home, card com foto, linha de notícia, item com miniatura. `mbs/article.tsx`: notícia, matéria e guia (sumário, aplicabilidade, revisão, fonte, compartilhar, "Discuta no fórum").
- `mbs/forum.tsx`: linha de tópico, linha de categoria, autor do post (foto, apelido, carro principal, desde), moldura do post (a solução aceita ganha borda verde-pinho e fundo pinho claro), estatísticas e caixa do evento.
- `forum/`: editor do fórum (barra de 44px com negrito, itálico, tachado, link, listas, citação, código e imagem), formulário de resposta com a citação em caixa granito, formulário de tópico (tipo em cartões de opção, carro da garagem), botões "Curtir" e "Útil" (fantasma, preenchidos quando marcados), seguir e as ferramentas da equipe numa caixa tracejada. O número de notificações novas aparece no cabeçalho num selo verde-pinho, ao lado do nome.
- Moderação (Fase 6): o autor do post mostra o nível na comunidade (texto semibold abaixo do carro). Post aguardando aprovação: borda esquerda e fundo do aviso (amarelo), com a frase "Aguardando aprovação da equipe"; post oculto (só a equipe vê): borda esquerda vermelha. "Denunciar" é um botão fantasma com bandeira. Textos legais (`mbs/legal.tsx`): data da versão sob o título e o aviso de rascunho em caixa de alerta.
- `mbs/market.tsx`: carro do Buy My Volvo, anúncio de peça.

## Assinaturas da direção

- **O nome do modelo como imagem.** Enquanto não há foto, o lugar dela mostra o nome do modelo enorme em granito, cortado na borda. O mesmo gesto abre o hub do modelo.
- **Respostas em números grandes** nos tópicos, à direita.
- **Garagem ao lado do nome** em todo post: "XC60 T8 2019" ajuda nas respostas técnicas.
- **Rótulos em verde e caixa alta** acima dos títulos de conteúdo (categoria, tipo).

## Ícone do site e aviso de cookies

- **Ícone** (`src/lib/seo/icon.tsx`, aba do navegador e tela inicial do celular): "MBS" em Albert Sans ExtraBold amarelo (`#fecc02`) sobre azul (`#006aa7`), as cores da bandeira da Suécia (sugestão do Rafa, 30/11/2026). É a única exceção ao acento único: vale só para o ícone, nunca para a interface.
- **Aviso de cookies** (Fase 8): faixa fixa no rodapé da tela, fundo do papel, fio de 2px em cima, título em negrito; "Recusar" (contorno) e "Permitir estatísticas" (verde-pinho) do mesmo tamanho.

## Anúncios (D-20)

Preparados e desligados. `AdSlot` não renderiza nada até ser ligado no painel. Quando ligado: rótulo "Publicidade", fundo granito, sempre separado do conteúdo; nunca dentro do fórum nem antes do título de uma matéria (proposta a confirmar quando os anúncios forem ligados).

## Não fazer

- Logo, wordmark, fontes ou elementos visuais da Volvo.
- Sombras, gradientes, cantos arredondados (fora o avatar).
- Uma segunda cor de acento, ou o verde em superfícies grandes além da faixa do Instagram.
- Fotos de terceiros sem crédito e sem link para a fonte.
