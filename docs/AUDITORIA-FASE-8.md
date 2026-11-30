# Auditoria da Fase 8 (30/11/2026)

Lighthouse 12.8.2 no **celular** (Moto G Power simulado, 4G lenta e CPU limitada, o padrão do Lighthouse), em 9 páginas do seed, contra o build de produção (`npm run build` + `npm start`) com a indexação ligada, como vai ficar no lançamento. Cada página rodou 3 vezes; vale a mediana do desempenho. Para repetir: `npm run audit:lighthouse` (D-111).

Meta do plano: **90 ou mais** em desempenho, acessibilidade e SEO nas páginas principais.

## Antes e depois

| Página        | Desempenho | Acessibilidade | Boas práticas | SEO       | LCP           | Peso total       |
| ------------- | ---------- | -------------- | ------------- | --------- | ------------- | ---------------- |
| Início        | 97 → 99    | 100 → 100      | 96 → 100      | 100 → 100 | 2,5 s → 1,9 s | 239 → 250 KB     |
| Notícia       | 96 → 95    | 100 → 100      | 96 → 100      | 100 → 100 | 1,9 s → 2,6 s | 239 → 249 KB     |
| Matéria       | 97 → 95    | 100 → 100      | 96 → 100      | 100 → 100 | 2,5 s → 2,6 s | 238 → 248 KB     |
| Guia          | 95 → 93    | 100 → 100      | 96 → 100      | 100 → 100 | 2,5 s → 2,6 s | 238 → 248 KB     |
| Hub do modelo | 96 → 97    | 100 → 100      | 96 → 100      | 100 → 100 | 2,6 s → 2,5 s | 242 → 252 KB     |
| Fórum         | 97 → 99    | 100 → 100      | 96 → 100      | 100 → 100 | 1,9 s → 1,9 s | **407 → 288 KB** |
| Tópico        | 90 → 97    | 100 → 100      | 96 → 100      | 91 → 91\* | 3,3 s → 2,5 s | **407 → 287 KB** |
| Peças         | 98 → 97    | 98 → 100       | 96 → 100      | 100 → 100 | 2,5 s → 2,5 s | 275 → 284 KB     |
| Anúncio       | 96 → 94    | 100 → 100      | 96 → 100      | 91 → 91\* | 2,6 s → 2,6 s | 231 → 242 KB     |

CLS (salto de layout) ficou em 0 em todas, antes e depois. Variações de 1 a 3 pontos no desempenho entre execuções são normais no Lighthouse; o "depois" já inclui o aviso de cookies (com um ID de teste do Google Analytics), que antes não existia e acrescenta cerca de 10 KB a cada página.

\* Ver "O que ficou" abaixo: é um efeito da medição, não um problema de SEO.

## O que foi corrigido

- **Erro no console em todas as páginas** (boas práticas 96): o navegador pedia `/favicon.ico` e recebia 404. O site ganhou ícone (provisório, gerado no build: o "S" da marca no grafite).
- **186 KB de JavaScript sem uso no fórum e nos tópicos:** o editor de texto (TipTap) ia para todo visitante, mesmo sem poder responder. Agora carrega só quando o formulário aparece, com uma moldura do mesmo tamanho no lugar (sem salto). Os formulários também deixaram de levar ao navegador a validação das variáveis de ambiente (`zod`). Resultado: tópico de 90 para 97, peso de 407 para 287 KB.
- **Aviso de cookies como LCP:** na primeira versão, o aviso só aparecia depois do JavaScript e virava o maior elemento da tela, atrasando o LCP. Agora ele vem no HTML do servidor, e um script mínimo o esconde antes da primeira pintura para quem já escolheu (sem piscar).
- **Títulos fora de ordem na lista de peças** (acessibilidade 98): a contagem de anúncios virou um título de nível 2 antes dos cartões.
- **SEO:** endereço canônico em todas as páginas públicas, imagem padrão de compartilhamento nas páginas sem imagem própria, `BreadcrumbList` nos tópicos, guia de estilo fora dos buscadores.

## O que ficou, e por quê

- **"Sem meta description" no tópico e no anúncio (SEO 91):** nessas páginas dinâmicas, o Next manda os metadados no fim do HTML para as pessoas (primeiro byte mais rápido) e no `<head>` para robôs. Conferido com os user agents do Googlebot, WhatsApp e Facebook: a descrição está no `<head>`. O Lighthouse atual não se identifica como robô, por isso marca a falta (D-110).
- **Cache de voltar/avançar do navegador** (informativo): as páginas dinâmicas saem com `Cache-Control: no-store`, padrão do Next para conteúdo por pessoa; o Lighthouse marca como "não acionável".
- **"Árvore de dependências de rede" e "atraso máximo de interação"** aparecem como informativos em todas as páginas; não entram na nota e não pedem mudança agora.

## Fora do Lighthouse (checklist 4.9 do plano)

- Sitemap com notícias, matérias, guias, tópicos, modelos, áreas do fórum e anúncios ativos; `robots.txt` liberando tudo menos painel, API e busca interna (só com a indexação ligada).
- Dados estruturados: Organization (home), NewsArticle/Article (textos), DiscussionForumPosting e BreadcrumbList (tópicos), BreadcrumbList (textos e anúncios), Product com Offer (anúncios).
- Estatísticas com consentimento (Google Analytics 4), Search Console e SPF/DKIM/DMARC: prontos no código; faltam as contas e os registros do Rafa (passo a passo em `STAGING.md`).
