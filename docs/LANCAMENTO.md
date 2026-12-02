# Lançamento: checklist do go-live

Passo a passo para pôr o Made by Sweden no ar em **madebysweden.com.br**. Cada item diz quem faz: **Rafa** (contas e painéis que só você acessa) ou **Claude** (código e workflows). Nada vai para a produção sem o seu OK: este checklist é revisado com você antes, e o dia do lançamento só começa quando você disser "pode lançar".

A produção usa o **mesmo projeto do Supabase do BMV** (D-05). O MBS só cria e altera coisas no schema `mbs`; o BMV continua intacto.

## 1. Antes do dia (preparação, nada muda no ar)

- [ ] **Rafa:** revisar no staging o conteúdo inicial: a página Sobre, a página Contato, os tópicos de boas-vindas de cada área do fórum e o ícone novo.
- [ ] **Rafa:** criar a caixa `nao-responda@madebysweden.com.br` na Hostinger (os e-mails de cadastro e senha saem dela), se ainda não existir.
- [ ] **Rafa:** SPF, DKIM e DMARC no DNS da Hostinger (passo a passo no `GUIA-OPERACAO.md`, "E-mail do domínio") e o teste com o Gmail ("Mostrar original": três PASS). Em 01/12/2026: SPF e DKIM certos; o DMARC falhava porque havia **dois** registros `_dmarc` (só pode haver um).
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
    Como conseguir cada segredo:
  - **`CRON_SECRET`** (e o `HASH_SALT` da Vercel): uma senha aleatória de 40+ caracteres, só letras e números. Gere no seu gerenciador de senhas (Chrome, iPhone, 1Password: "gerar senha forte") ou peça para eu gerar. O `CRON_SECRET` tem que ser **o mesmo** na Vercel (Production) e no GitHub.
  - **`SUPABASE_SERVICE_ROLE_KEY`**: Supabase → projeto do BMV → Project Settings → **API Keys**. O melhor é criar uma chave só do MBS: na aba das chaves novas, **Secret keys → New secret key**, nome "madebysweden" (dá para revogar sem afetar o BMV). Se o painel só mostrar as chaves antigas, use a `service_role` da aba **Legacy API keys**. Vai na Vercel (Production) e no GitHub.
  - **`BACKUP_PASSPHRASE`**: uma frase que só você saiba, com 20+ caracteres (por exemplo, cinco palavras aleatórias). Guarde no seu gerenciador de senhas **antes** de pôr no GitHub: o GitHub não mostra o valor de novo, e sem ela os backups não abrem.
  - `SITE_URL`, `MONITOR_URL` e `BACKUP_ENABLED` **só no dia** (passo 2.7): antes disso, as tarefas chamariam um site que ainda não está no ar e o monitor abriria um aviso de "fora do ar".
- [ ] **Rafa (autorizado em 01/12/2026):** login com Google, como no BMV. O Google já está configurado no Supabase do BMV; falta só dizer ao Supabase que o MBS também pode receber o login:
  1. Supabase → projeto do BMV → **Authentication** → **URL Configuration** → **Redirect URLs** → **Add URL**: `https://madebysweden.com.br/**` (vale para o login dos membros e o do painel). Não mude o **Site URL** (é o do BMV).
  2. Vercel → Production: `AUTH_GOOGLE_ENABLED` = `true`.
  3. Nada muda no Google Cloud: o endereço de retorno do Google é o do Supabase, que já está lá. A tela do Google mostra o nome do app configurado para o BMV; se quiser, ele pode ser trocado por um nome do ecossistema (Google Cloud → OAuth consent screen), mas não é obrigatório.

## 2. Dia do lançamento

1. **Claude, com o seu OK:** workflow **Banco: migrations** primeiro sem marcar nada (lista o que falta), depois com **Aplicar** e **bootstrap** marcados. Cria o schema `mbs`, as áreas do fórum, as páginas Sobre e Contato, os modelos e os tópicos de boas-vindas. Nada fictício vai para a produção.
2. **Claude:** liberar o deploy da `main` no `vercel.json` (D-53, D-57) e fazer o merge: a Vercel publica a produção no endereço `*.vercel.app` do projeto.
3. **Rafa:** domínio na Vercel (Settings → Domains): `madebysweden.com.br` e `www.madebysweden.com.br` (com o `www` redirecionando para o endereço sem `www`). No DNS da Hostinger (hPanel → Domínios → madebysweden.com.br → DNS / Nameservers), **troque** o que aponta para a hospedagem da Hostinger pelos registros que a Vercel mostrar:
   - hoje há **dois registros `A` no `@`** (`91.108.100.123` e `191.101.228.13`): apague os dois e crie o `A` que a Vercel indicar;
   - hoje o **`www` é um `CNAME` para a CDN da Hostinger** (`www.madebysweden.com.br.cdn.hstgr.net`): troque pelo `CNAME` da Vercel; se o hPanel não deixar, desligue antes a CDN do site na Hostinger;
   - **não mexa** nos registros de e-mail (MX, SPF, DKIM, DMARC) nem no `google-site-verification`.
   - **não troque os nameservers** para os da Vercel, mesmo que ela sugira: o DNS passaria a ser o da Vercel, vazio, e o e-mail e a verificação do Google parariam (aconteceu em 01/12/2026);
   - se o hPanel der erro ao trocar o `A` do `@`, desligue antes a **CDN** do site na Hostinger (Sites → Painel → Desempenho → CDN) e apague também os `AAAA` do `@`, que levam quem usa IPv6 para a hospedagem antiga;
     A propagação leva de minutos a algumas horas.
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
