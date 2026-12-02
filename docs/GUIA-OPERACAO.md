# Guia de operação do Made by Sweden

Como cuidar do site no dia a dia, sem terminal. O painel fica em **madebysweden.com.br/admin** (entre com o seu e-mail; quem está em `ADMIN_EMAILS` é administrador).

## Onde fica cada coisa

| Serviço                           | Para quê                                                      |
| --------------------------------- | ------------------------------------------------------------- |
| Painel do site (`/admin`)         | publicar, revisar releases, moderar, ver erros, configurações |
| Vercel                            | hospedagem; variáveis de ambiente; redeploy                   |
| Supabase (o mesmo projeto do BMV) | banco de dados, login e fotos (o MBS usa só o schema `mbs`)   |
| GitHub (Actions)                  | tarefas a cada 15 minutos, backup diário, monitor, migrations |
| Hostinger                         | domínio, DNS e as caixas de e-mail                            |
| Cloudflare Turnstile              | verificação contra robôs no cadastro                          |
| Google Analytics e Search Console | estatísticas (com consentimento) e presença no Google         |

## Publicar uma notícia, matéria ou guia

1. Painel → **Posts e páginas** → **Novo post**: escolha o tipo, escreva, ponha a categoria, os modelos e a imagem de destaque.
2. Imagem da Volvo (press release) sempre com o crédito "Foto: Volvo Cars / divulgação" e o link da fonte.
3. **Publicar** agora ou **Agendar** (a tarefa das 15 em 15 minutos publica na hora marcada). Todo texto publicado ganha um tópico no fórum, em "Notícias e matérias", para a conversa.
4. As páginas Sobre e Contato também são editadas aqui.

## Revisar press releases

Os e-mails de release que chegam na caixa de releases viram **rascunhos** traduzidos. O site nunca publica sozinho.

1. Painel → **Press releases**: abra o rascunho; o original fica ao lado da tradução.
2. Confira os nomes, os números e as imagens (com crédito e link da fonte) e ajuste o texto.
3. Publique ou descarte. O **Glossário** ensina termos que a tradução deve manter.

### Importar releases antigos (arquivo)

Releases que já saíram (por exemplo, salvos em PDF da sala de imprensa) entram por arquivo, publicados com a data original. Cada release vira um arquivo `.md` em `content/press/<lote>/`: um cabeçalho com título, endereço, linha fina, data, categoria, modelos, fonte e foto (texto alternativo, legenda e crédito "Foto: … Volvo Cars / divulgação"), e depois o texto (`## ` intertítulo, `- ` lista, `> ` citação, `[texto](https://…)` link). Os contatos da assessoria nunca entram.

1. Peça ao Claude para preparar o lote a partir dos PDFs (ou escreva os arquivos) e revise no GitHub.
2. GitHub → **Actions** → **Conteúdo: importar releases** → **Run workflow**, primeiro sem marcar nada (lista o que seria publicado), depois com **Publicar** marcado.
3. Os posts aparecem no site logo depois (o workflow limpa o cache do site no fim). Rodar de novo não duplica: o que já existe é pulado. Para corrigir um texto ou trocar o link da fonte depois, edite no painel.

## Moderar

Painel → **Moderação**:

- **Fila:** apresentações de membros novos (o fórum só libera depois de você aprovar), posts retidos por termos suspeitos e anúncios retidos. **Aprovar** publica e avisa; **Recusar** manda o motivo ao autor.
- **Denúncias:** três denúncias tiram um post ou anúncio do ar até a sua decisão. Você pode ocultar, restaurar ou arquivar as denúncias.
- **Membros:** histórico de cada pessoa e sanções (advertência, suspensão, banimento; "ocultar tudo" para contas de spam).
- **Bloqueios:** termos e domínios bloqueados, quantos posts de membro novo passam pela equipe, onde ele começa e quem pode anunciar peças.

## Backups

- **Automático:** todo dia às 03:23 (Brasília), o GitHub guarda uma cópia cifrada do banco do MBS (schema `mbs`) e de todas as fotos. Cada cópia fica 30 dias em GitHub → Actions → **Banco: backup** → a execução → **Artifacts**.
- **À mão:** GitHub → Actions → **Banco: backup** → **Run workflow** (antes de uma mudança grande, por exemplo).
- **A frase do backup (`BACKUP_PASSPHRASE`)** abre os arquivos. Guarde num lugar seguro fora do GitHub: sem ela, os backups não servem para nada.

### Restaurar (só numa emergência)

Restaurar troca o banco do MBS pelo da cópia: tudo o que aconteceu depois dela se perde. Faça só se o banco tiver se perdido ou corrompido.

1. Ligue o **modo manutenção** (abaixo).
2. Baixe o artefato do dia certo no GitHub.
3. Peça a uma sessão do Claude Code: "restaurar este backup do MBS na produção", com o arquivo e a frase. O comando é `npm run db:restore -- <arquivo> --replace --to-production` (e `--media` se as fotos também se perderam). Ele confere o arquivo e a contagem de cada tabela antes de terminar.
4. Confira o site e desligue o modo manutenção.

A restauração é testada automaticamente a cada mudança no código (teste "backup and restore") e deve ser testada à mão no lançamento (LANCAMENTO.md, 2.8).

## Trocar a senha do banco

O banco é um só para o MBS e o BMV (o mesmo projeto do Supabase). Trocou a senha em Supabase → Database → Settings? Atualize **os três lugares no mesmo momento**, senão o site que ficou com a senha antiga para de abrir as páginas que leem o banco (aconteceu com o BMV em 02/12/2026):

1. Vercel → projeto **buymyvolvo** → `DATABASE_URL` (Production) e **Redeploy**.
2. Vercel → projeto **madebysweden** → `DATABASE_URL` (Production) e **Redeploy**.
3. GitHub do MBS → Secrets → `MIGRATION_DATABASE_URL` (o endereço do **Session pooler**, porta 5432).

Os dois `DATABASE_URL` usam o **Transaction pooler** (porta 6543). Depois, confira: `madebysweden.com.br/api/health` mostra `"database":true` e a home do BMV mostra os anúncios (ou "Nenhum anúncio publicado ainda"), sem "This page couldn't load".

## Modo manutenção

Para parar o site público por alguns minutos (uma restauração, uma mudança grande):

1. Vercel → Settings → Environment Variables → Production: `MAINTENANCE_MODE` = `true`.
2. Deployments → no último deploy, **⋯** → **Redeploy**. Em 1 ou 2 minutos, o site mostra "Voltamos já" (com o aviso de independência). O painel continua funcionando.
3. Para voltar: apague a variável (ou ponha `false`) e faça **Redeploy** de novo.

## Site fora do ar

O GitHub confere o site a cada 15 minutos. Se ele não abrir (duas tentativas, com 1 minuto de intervalo), abre uma issue **"Site fora do ar"** no repositório, e você recebe um e-mail do GitHub. Quando o site volta, a issue fecha sozinha.

O que conferir, nesta ordem:

1. **status.vercel.com** e **status.supabase.com**: se um deles está com problema, é só esperar.
2. Vercel → Deployments: o último deploy deu erro? Use **Promote**/**Instant Rollback** num deploy anterior que funcionava.
3. `madebysweden.com.br/api/health`: `"database":false` indica problema no banco (Supabase).

## Erros do servidor

Painel → **Erros**: o que deu errado no site, agrupado por página e mensagem, com quantas vezes aconteceu. Os administradores recebem um resumo por e-mail, no máximo um a cada 6 horas. Erro novo e repetido: mande a mensagem para uma sessão do Claude Code. Depois de resolvido, **Marcar como resolvido**.

## Tarefas automáticas (a cada 15 minutos)

GitHub → Actions → **Tarefas agendadas**: publicar os agendados, ler e traduzir releases (só rascunhos), expirar e avisar anúncios de peças, mandar notificações do fórum, limpar imagens não usadas e avisar erros novos. Se uma falhar, o GitHub manda e-mail; dá para rodar uma tarefa à mão em **Run workflow**.

## E-mail do domínio: SPF, DKIM e DMARC

Quando o site manda um e-mail (confirmação de cadastro, troca de senha, avisos do fórum), o Gmail ou o Outlook se pergunta: "esse e-mail veio mesmo do madebysweden.com.br, ou alguém está se passando por ele?". Três registros no DNS respondem:

- **SPF:** a lista de quem pode mandar e-mail em nome de @madebysweden.com.br ("só a Hostinger").
- **DKIM:** uma assinatura digital. A Hostinger assina cada e-mail, e o DNS publica a chave para conferir. Prova que ninguém mexeu no e-mail no caminho.
- **DMARC:** a instrução para quando algo falha, mais um relatório diário para você.

Sem eles, os e-mails do site tendem a cair no spam, e as pessoas não conseguem confirmar o cadastro.

**Como configurar (cerca de 10 minutos, tudo no hPanel da Hostinger):**

1. hPanel → **E-mails** → escolha madebysweden.com.br.
2. Procure **Conectar domínio**, **Autenticação** ou **Configurações de DNS**. Como o DNS está na própria Hostinger, costuma haver um botão de **configuração automática**, que cria o SPF e o DKIM.
3. hPanel → **Domínios** → madebysweden.com.br → **DNS / Nameservers** → registro **TXT**: nome `_dmarc`, valor `v=DMARC1; p=none; rua=mailto:falecom@madebysweden.com.br`. **Só pode haver um registro `_dmarc`:** se a configuração automática já tiver criado um (por exemplo, `v=DMARC1; p=none`), edite esse em vez de criar outro. Com dois, o DMARC falha mesmo com SPF e DKIM certos.
4. Teste: peça "Esqueci minha senha" no site para um endereço do Gmail, abra o e-mail → **⋮** → **Mostrar original**: SPF, DKIM e DMARC devem aparecer como **PASS**.

`p=none` só observa e manda relatórios. Depois de 2 a 4 semanas sem falhas, troque para `p=quarantine` (e-mails falsos vão para o spam).

Registros esperados (confira com o que o hPanel mostrar): SPF `v=spf1 include:_spf.mail.hostinger.com ~all` no `@`; três CNAME `hostingermail-a/b/c._domainkey` apontando para `dkim.mail.hostinger.com` (os valores exatos aparecem no hPanel). Só pode haver **um** registro SPF: se já existir um, junte os `include:` nele.
