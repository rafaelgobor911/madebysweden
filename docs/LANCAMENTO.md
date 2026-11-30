# Lançamento: checklist do go-live

Passo a passo para pôr o Made by Sweden no ar em **madebysweden.com.br**. Cada item diz quem faz: **Rafa** (contas e painéis que só você acessa) ou **Claude** (código e workflows). Nada vai para a produção sem o seu OK: este checklist é revisado com você antes, e o dia do lançamento só começa quando você disser "pode lançar".

A produção usa o **mesmo projeto do Supabase do BMV** (D-05). O MBS só cria e altera coisas no schema `mbs`; o BMV continua intacto.

## 1. Antes do dia (preparação, nada muda no ar)

- [ ] **Rafa:** revisar no staging o conteúdo inicial: a página Sobre, a página Contato, os tópicos de boas-vindas de cada área do fórum e o ícone novo.
- [ ] **Rafa:** criar a caixa `nao-responda@madebysweden.com.br` na Hostinger (os e-mails de cadastro e senha saem dela), se ainda não existir.
- [ ] **Rafa:** SPF, DKIM e DMARC no DNS da Hostinger (passo a passo no `GUIA-OPERACAO.md`, "E-mail do domínio") e o teste com o Gmail ("Mostrar original": três PASS).
- [ ] **Rafa:** variáveis de **Production** na Vercel (Settings → Environment Variables → Production). O build de produção falha, de propósito, se faltar alguma obrigatória:

| Variável                                                                                  | O que colocar                                                                                      |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                                                                    | `https://madebysweden.com.br`                                                                      |
| `DATABASE_URL`                                                                            | Supabase do BMV → Connect → **Transaction pooler** (porta 6543), com a senha do banco              |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`                               | Supabase do BMV → Project Settings → API (as mesmas do BMV)                                        |
| `SUPABASE_SERVICE_ROLE_KEY`                                                               | Supabase do BMV → Project Settings → API → service_role (secreta)                                  |
| `HASH_SALT`, `CRON_SECRET`                                                                | dois valores aleatórios novos, de 40+ caracteres cada (eu gero se você pedir; nunca os do staging) |
| `ADMIN_EMAILS`                                                                            | o seu e-mail (e de quem mais for administrador), separados por vírgula                             |
| `MAIL_SMTP_USER`, `MAIL_SMTP_PASSWORD`                                                    | `nao-responda@madebysweden.com.br` e a senha dela                                                  |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`                                  | as chaves do Turnstile, com `madebysweden.com.br` na lista de domínios do widget                   |
| `LEGAL_CONTROLLER_DOCUMENT`                                                               | `CPF ` seguido do seu CPF                                                                          |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID`                                                           | `G-83D9V4TZHC`                                                                                     |
| `BMV_SUPABASE_URL`, `BMV_SUPABASE_ANON_KEY`                                               | os mesmos valores das duas `NEXT_PUBLIC_SUPABASE_*` (é o mesmo projeto)                            |
| `ANTHROPIC_API_KEY`, `RELEASES_MAIL_USER`, `RELEASES_MAIL_PASSWORD`, `RELEASES_NOTIFY_TO` | as mesmas do staging, para os press releases (opcionais: sem elas, o pipeline fica parado)         |

Não ponha em Production: `NEXT_PUBLIC_DEMO_MODE`, `ADMIN_TEST_LOGIN_EMAIL`, `STAGING_PASSWORD`. A `NEXT_PUBLIC_ALLOW_INDEXING` entra só no dia (passo 2.4).

- [ ] **Rafa:** no GitHub do MBS (Settings → Secrets and variables → Actions):
  - Secrets: `MIGRATION_DATABASE_URL` (Supabase do BMV → Connect → **Session pooler**, porta 5432), `CRON_SECRET` (o mesmo da Vercel), `SUPABASE_SERVICE_ROLE_KEY` e `BACKUP_PASSPHRASE` (uma frase longa, 20+ caracteres; **guarde também fora do GitHub**: sem ela nenhum backup abre).
  - Variables: `SUPABASE_URL` (a Project URL do Supabase).
- [ ] **Rafa (autorização) + Claude:** só para o login com Google, incluir `https://madebysweden.com.br/conta/confirmar` e `https://madebysweden.com.br/admin/auth/callback` nas Redirect URLs do Supabase Auth (Authentication → URL Configuration). É a única mudança no projeto do BMV e não afeta o site dele.

## 2. Dia do lançamento

1. **Claude, com o seu OK:** workflow **Banco: migrations** primeiro sem marcar nada (lista o que falta), depois com **Aplicar** e **bootstrap** marcados. Cria o schema `mbs`, as áreas do fórum, as páginas Sobre e Contato, os modelos e os tópicos de boas-vindas. Nada fictício vai para a produção.
2. **Claude:** liberar o deploy da `main` no `vercel.json` (D-53, D-57) e fazer o merge: a Vercel publica a produção no endereço `*.vercel.app` do projeto.
3. **Rafa:** domínio na Vercel (Settings → Domains): `madebysweden.com.br` e `www.madebysweden.com.br` (com o `www` redirecionando para o endereço sem `www`). Copie os registros que a Vercel mostrar (um `A` para `@` e um `CNAME` para `www`) no DNS da Hostinger. A propagação leva de minutos a algumas horas.
4. **Rafa:** com o domínio respondendo, `NEXT_PUBLIC_ALLOW_INDEXING=true` em Production e **Redeploy** (Deployments → ⋯ → Redeploy). Só agora o Google pode indexar.
5. **Juntos, conferindo no ar:**
   - [ ] a home abre em `https://madebysweden.com.br`, com cadeado, e o `www` redireciona;
   - [ ] criar uma conta de teste: o e-mail de confirmação chega (e não no spam);
   - [ ] apresentar-se no fórum e aprovar a apresentação no painel;
   - [ ] o painel abre com o seu e-mail (`/admin`);
   - [ ] `https://madebysweden.com.br/api/health` mostra `"ok":true`;
   - [ ] `https://madebysweden.com.br/robots.txt` libera o site e aponta o sitemap;
   - [ ] os carros do Buy My Volvo aparecem na home e nos hubs;
   - [ ] o aviso de cookies aparece e, ao permitir, o Google Analytics recebe a visita (Tempo real).
6. **Rafa:** Search Console → Sitemaps → enviar `https://madebysweden.com.br/sitemap.xml`.
7. **Rafa:** no GitHub (Variables): `SITE_URL` e `MONITOR_URL` = `https://madebysweden.com.br` (liga as tarefas a cada 15 minutos e o monitor de disponibilidade) e `BACKUP_ENABLED` = `true` (liga o backup diário).
8. **Claude:** rodar **Banco: backup** à mão uma vez e testar a restauração do arquivo num banco local.
9. **Rafa:** excluir a conta de teste (Minha conta → Privacidade e dados).

## 3. Depois

- Primeira semana: olhar o painel → **Erros** e a fila de moderação todo dia.
- Em 2 a 4 semanas sem falhas nos relatórios do DMARC: trocar `p=none` por `p=quarantine`.
- Primeiras matérias: pelo painel (os press releases chegam como rascunho para revisar).
- Se o site passar a ter receita (anúncios), a Vercel precisa do plano Pro (O-06).
