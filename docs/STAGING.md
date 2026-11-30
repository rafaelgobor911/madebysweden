# Staging: passo a passo (sem terminal)

O staging é o site de testes: igual ao de verdade, com dados de exemplo, protegido por senha e fora do Google. É nele que você escreve, agenda e publica matérias para revisar cada fase. Leva uns 20 minutos, uma vez só.

**Antes de começar:** use as mesmas contas do BMV (Supabase, Vercel e GitHub). Os valores secretos (senhas e chaves) vão direto do Supabase para a Vercel. Guarde-os no seu gerenciador de senhas, **nunca no chat**.

## 1. Supabase: banco do staging

1. Entre em [supabase.com](https://supabase.com/dashboard) e clique em **New project**.
2. Preencha:
   - **Name:** `madebysweden-staging`
   - **Database password:** crie uma senha **só com letras e números** (sem `#`, `/`, `?`, `@`) e guarde-a.
   - **Region:** East US (North Virginia), a mesma do BMV.
   - Plano **Free**.
3. Clique em **Create new project** e espere uns 2 minutos.
4. Clique no botão **Connect** (no topo):
   - Aba **Connection String**, opção **Transaction pooler** (porta 6543): copie o endereço que começa com `postgresql://` e troque `[YOUR-PASSWORD]` (com os colchetes) pela senha do passo 2. Esse é o **DATABASE_URL**.
   - Aba **App Frameworks**, **Next.js**: copie o valor de `NEXT_PUBLIC_SUPABASE_URL` e o da chave pública (`NEXT_PUBLIC_SUPABASE_ANON_KEY` ou `..._PUBLISHABLE_KEY`).
5. Em **Project Settings → API Keys**, copie a chave **service_role** (pode estar na aba **Legacy API Keys**). Se a tela mostrar só **Secret keys**, copie uma secret key. Essa é a **SUPABASE_SERVICE_ROLE_KEY**: ela dá acesso total ao banco de testes.

Se o Supabase avisar que você chegou ao limite de projetos gratuitos, pare aqui e me avise.

Não é preciso criar tabelas nem rodar nada: o primeiro deploy do staging monta o banco e carrega os dados de exemplo sozinho.

## 2. Vercel: importar o projeto

1. Entre em [vercel.com](https://vercel.com) com o GitHub.
2. **Add New… → Project** e clique em **Import** ao lado de `madebysweden`. Se ele não aparecer, clique em **Adjust GitHub App Permissions** e libere o repositório.
3. Na tela seguinte, não mude nada e clique em **Deploy**.

A Vercel vai publicar a `main` atual (o site da Fase 1, com dados fictícios) num endereço `.vercel.app`. Isso é esperado:

- o endereço não é o madebysweden.com.br e fica fora do Google;
- depois que você aprovar a Fase 2, a `main` para de publicar até o lançamento.

## 3. Vercel: variáveis do staging

Em **Settings → Environment Variables**, adicione as variáveis abaixo. Em cada uma, em **Environments**, deixe marcado **só Preview** (desmarque Production e Development).

Dica: a Vercel aceita colar várias de uma vez. Monte o bloco abaixo no seu gerenciador de senhas, preencha e cole no campo **Key**.

```
DATABASE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
HASH_SALT=
CRON_SECRET=
ADMIN_EMAILS=
STAGING_PASSWORD=
NEXT_PUBLIC_DEMO_MODE=true
ADMIN_TEST_LOGIN_EMAIL=teste@madebysweden.com.br
```

| Variável                                                    | O que colocar                                                                                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                              | O endereço do passo 1.4 (Transaction pooler, já com a senha)                                                                                        |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Os dois valores do passo 1.4                                                                                                                        |
| `SUPABASE_SERVICE_ROLE_KEY`                                 | A chave do passo 1.5                                                                                                                                |
| `HASH_SALT`                                                 | Uma senha aleatória de **40 caracteres ou mais**, só letras e números (use o gerador do seu gerenciador de senhas)                                  |
| `CRON_SECRET`                                               | Outra senha aleatória de 40 caracteres ou mais, diferente da anterior                                                                               |
| `ADMIN_EMAILS`                                              | O seu e-mail (será administrador quando o login com Google estiver ligado)                                                                          |
| `STAGING_PASSWORD`                                          | A senha que o navegador vai pedir para abrir o staging. Escolha uma fácil de digitar no celular                                                     |
| `NEXT_PUBLIC_DEMO_MODE`                                     | `true`: mostra a faixa "dados fictícios" e libera o login de teste                                                                                  |
| `ADMIN_TEST_LOGIN_EMAIL`                                    | `teste@madebysweden.com.br`: o botão "Entrar com o login de teste" entra no painel como administrador. Não precisa existir; nenhum e-mail é enviado |

## 4. Vercel: liberar o acesso

Em **Settings → Deployment Protection**, desligue **Vercel Authentication** e salve.

O staging continua protegido pela senha `STAGING_PASSWORD`. Sem esse passo, as tarefas agendadas não conseguem chamar o site.

## 5. Publicar o staging

Me avise aqui no chat. Eu atualizo o branch `staging` e a Vercel publica.

Depois disso, o endereço aparece em **Deployments**, na linha do branch `staging`. Ele termina em `-git-staging-….vercel.app` e não muda nas próximas fases.

## 6. Testar

1. Abra o endereço. O navegador pede usuário e senha: use qualquer usuário e a `STAGING_PASSWORD`.
2. Vá a `/admin`, clique em **Entrar com o login de teste** e escreva, agende e publique uma matéria com imagens.

## 7. Tarefas agendadas (opcional, recomendado)

Elas confirmam os agendados a cada 15 minutos e mantêm o Supabase gratuito acordado: ele pausa depois de 7 dias sem uso.

Os agendados aparecem na hora certa mesmo sem as tarefas.

No GitHub, em `rafaelgobor911/madebysweden` → **Settings → Secrets and variables → Actions**:

- Aba **Secrets → New repository secret**: `CRON_SECRET`, com o mesmo valor da Vercel.
- Aba **Variables → New repository variable**: `SITE_URL`, com o endereço do staging (passo 5), começando com `https://`.

## 8. Endereço próprio (opcional, depois)

Se quiser `staging.madebysweden.com.br`, me avise: são dois passos, um na Vercel e um no DNS da Hostinger.

O login com Google no painel também fica para depois. O login de teste basta para revisar.

## Fase 3: press releases no staging

Com a caixa e a chave prontas, acrescente na Vercel, em **Settings → Environment Variables** (só **Preview**, como as outras):

| Variável                 | O que colocar                                                                                              |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`      | A chave da Anthropic só do MBS (console.anthropic.com → API Keys)                                          |
| `RELEASES_MAIL_USER`     | `releases@madebysweden.com.br`                                                                             |
| `RELEASES_MAIL_PASSWORD` | A senha dessa caixa na Hostinger                                                                           |
| `RELEASES_NOTIFY_TO`     | Opcional: quem recebe o aviso de rascunhos novos (vírgula entre e-mails). Sem ela, vai para `ADMIN_EMAILS` |

Depois, me avise aqui: eu atualizo o branch `staging` e a Vercel publica com as variáveis novas.

Para testar:

1. Encaminhe um press release para a caixa com o encaminhamento automático, ou espere um chegar pela lista da Volvo.
2. No painel, abra **Press releases** e clique em **Verificar a caixa agora**. Leva um ou dois minutos.
3. Abra o release, confira a tradução ao lado do original e clique em **Publicar agora**, ou descarte.

Depois que a Fase 3 for aprovada, a caixa passa a ser lida sozinha a cada 15 minutos.

## Fase 4: contas no staging

O cadastro já funciona no staging sem nada novo: sem a caixa de e-mail configurada, o modo de demonstração mostra na tela o link que iria por e-mail ("abrir o link do e-mail").

Para receber os e-mails de verdade, crie a caixa `nao-responda@madebysweden.com.br` na Hostinger e acrescente na Vercel (só **Preview**):

| Variável             | O que colocar                      |
| -------------------- | ---------------------------------- |
| `MAIL_SMTP_USER`     | `nao-responda@madebysweden.com.br` |
| `MAIL_SMTP_PASSWORD` | A senha dessa caixa                |

Depois me avise para eu publicar de novo.

Para testar: **Entrar** no cabeçalho → **Criar conta** → abrir o link (do e-mail ou da tela) → **Minha conta**: editar perfil, garagem com fotos, preferências, baixar os dados e excluir a conta.

## Fase 5: fórum no staging

Nada novo para configurar: no build, a Vercel aplica a migration do fórum e, como o fórum do staging ainda está vazio, cria as seções, as áreas e os tópicos de exemplo (com os membros fictícios e um tópico para cada matéria publicada). Os dados que você já criou continuam.

Para testar com duas contas (uma janela normal e outra anônima):

1. Em **Fórum**, abra o tópico do ERAD: solução em destaque, citação, guia relacionado.
2. Com a conta A: **Novo tópico** → **Pergunta técnica**, com uma foto e o carro da garagem.
3. Com a conta B: curta, responda com `@apelido-da-conta-A`.
4. Com a conta A: o número de notificações aparece no cabeçalho; abra, marque a resposta como solução, cite e edite o título.
5. Para as ferramentas da equipe (fixar, fechar, mover, ocultar), entre com um e-mail que esteja em `ADMIN_EMAILS`.

Os e-mails de notificação saem pela tarefa agendada (`send-notifications`), que o GitHub roda a partir da `main`; no staging, eles ficam no registro de e-mails até o merge.

## Fase 6: moderação no staging

No build, a Vercel aplica a migration e cria a simulação de moderação (uma vez): conta de spam, primeira resposta de uma novata e duas denúncias.

**Verificação contra robôs (Turnstile), opcional no staging e obrigatória na produção:**

1. Em dash.cloudflare.com → **Turnstile** → **Add widget**: nome "Made by Sweden", domínios `madebysweden-git-staging-buy-my-volvo.vercel.app` (e, no lançamento, `madebysweden.com.br`), modo **Managed**.
2. Copie a **Site Key** e a **Secret Key** para a Vercel (só **Preview** por enquanto):

| Variável                         | O que colocar |
| -------------------------------- | ------------- |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Site Key      |
| `TURNSTILE_SECRET_KEY`           | Secret Key    |

3. Me avise para eu publicar de novo.

**Para testar:** entre no painel (login de teste ou seu e-mail) → **Moderação**. Aprove a resposta da Carla, oculte a resposta grosseira, recuse o anúncio retido por denúncias e bane a conta "oportunidade.ja" com "ocultar todos os posts". Depois, com uma conta nova no site, abra um tópico: ele aparece como "aguardando aprovação" até você aprovar na fila.

## Fase 7: dados do responsável nos textos legais

Os Termos e a Política de privacidade mostram o seu nome e o e-mail falecom@. O CPF fica fora do código (o repositório é público): acrescente na Vercel, em **Preview** e, no lançamento, em **Production**:

| Variável                    | O que colocar                                 |
| --------------------------- | --------------------------------------------- |
| `LEGAL_CONTROLLER_DOCUMENT` | `CPF ` seguido do seu CPF, com pontos e traço |

Sem ela, as páginas mostram "[CPF ou CNPJ a configurar]".

## Fase 7: carros do Buy My Volvo e classificados no staging

No build, a Vercel aplica a migration e cria os anúncios de peças de exemplo (uma vez).

**Carros do BMV na home e nos hubs de modelo.** O MBS lê os anúncios públicos do BMV pela API do Supabase do BMV, com a chave pública (a mesma que o site do BMV usa no navegador), sem mudar nada no BMV:

1. No Supabase, abra o projeto do **Buy My Volvo** → **Project Settings** → **API**.
2. Copie a **Project URL** e a chave **anon public** para a Vercel do MBS (em **Preview** agora e, no lançamento, em **Production**):

| Variável                | O que colocar                         |
| ----------------------- | ------------------------------------- |
| `BMV_SUPABASE_URL`      | Project URL do projeto do BMV         |
| `BMV_SUPABASE_ANON_KEY` | chave "anon public" do projeto do BMV |

3. Me avise para eu publicar de novo.

Sem elas, a home e os hubs mostram só os links "Ver carros no Buy My Volvo" e "Anunciar meu Volvo".

**Para testar os classificados:** em **Peças**, filtre por modelo e abra um anúncio (sem entrar, o contato fica escondido). Com uma conta nova: apresente-se no fórum, aprove a apresentação no painel e anuncie uma peça com foto; depois, em **Minha conta → Meus anúncios**, marque como vendido, renove ou exclua. No painel, **Moderação** mostra o anúncio retido por 3 denúncias, e **Moderação → Bloqueios** tem a configuração "Quem pode anunciar" e "Dias no ar".

## Fase 8: estatísticas, Search Console e e-mail do domínio

Nada disto é obrigatório no staging; tudo vale para o lançamento.

### Google Analytics 4 (estatísticas, só com consentimento)

1. Em analytics.google.com → **Administrador** → **Criar** → **Propriedade**: nome "Made by Sweden", fuso "Brasil (São Paulo)", moeda "Real brasileiro".
2. **Fluxos de dados** → **Web**: endereço `https://madebysweden.com.br`, nome "Site".
3. Copie o **ID da métricas** (começa com `G-`) para a Vercel, só em **Production**:

| Variável                        | O que colocar    |
| ------------------------------- | ---------------- |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | o ID `G-XXXXXXX` |

Com ela, o site mostra o aviso de cookies e só carrega o Google depois que a pessoa permite. Evite ligar em **Preview**: as visitas de teste entrariam nas estatísticas (se quiser ver o aviso no staging, crie uma propriedade separada só para testes).

### Google Search Console

1. Em search.google.com/search-console → **Adicionar propriedade** → **Domínio**: `madebysweden.com.br`.
2. O Google mostra um registro **TXT**: crie-o no DNS da Hostinger (hPanel → **Domínios** → madebysweden.com.br → **DNS / Nameservers**) e clique em **Verificar**. Esse jeito cobre `www` e o domínio sem `www` de uma vez.
3. Depois do lançamento (indexação ligada), em **Sitemaps**, envie `https://madebysweden.com.br/sitemap.xml`.

Alternativa sem DNS: propriedade do tipo **Prefixo do URL** com a verificação **Tag HTML**; copie só o valor de `content` para a variável `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` (Production) e me avise para publicar.

### SPF, DKIM e DMARC (e-mails do site sem cair no spam)

Os e-mails de cadastro, senha e notificações saem pela Hostinger. No hPanel → **E-mails** → madebysweden.com.br, a Hostinger mostra os registros certos para a sua conta (em **Conectar domínio** ou **Configurações de DNS**) e, como o DNS está na própria Hostinger, costuma oferecer **configurar automaticamente**. Confira que existam:

| Tipo  | Nome                         | Valor                                                                       |
| ----- | ---------------------------- | --------------------------------------------------------------------------- |
| TXT   | `@`                          | `v=spf1 include:_spf.mail.hostinger.com ~all`                               |
| CNAME | `hostingermail-a._domainkey` | o valor que o hPanel mostrar (termina em `dkim.mail.hostinger.com`)         |
| CNAME | `hostingermail-b._domainkey` | idem                                                                        |
| CNAME | `hostingermail-c._domainkey` | idem                                                                        |
| TXT   | `_dmarc`                     | `v=DMARC1; p=none; rua=mailto:falecom@madebysweden.com.br; adkim=r; aspf=r` |

- **Um único registro SPF:** se já houver um `v=spf1`, junte os `include:` num registro só, em vez de criar outro.
- **DMARC:** comece com `p=none` (só observa e manda relatórios). Depois de 2 a 4 semanas sem falhas nos relatórios, troque para `p=quarantine`.
- **Para conferir:** peça uma troca de senha no site para um endereço do Gmail, abra o e-mail → **⋮** → **Mostrar original**: SPF, DKIM e DMARC devem aparecer como **PASS**. Ou use o endereço de teste do mail-tester.com.

Fontes: [Hostinger: registros DNS do e-mail](https://www.hostinger.com/support/email/hostinger-email-dns-records), [Hostinger: configurar o domínio manualmente](https://www.hostinger.com/support/8671319-set-up-a-domain-for-hostinger-email-manually/) e [Hostinger: registro DMARC](https://www.hostinger.com/support/8412851-how-to-add-a-dmarc-record-for-hostinger-email/).

## Fase 9: o que revisar no staging antes do lançamento

O build do staging agora também roda o bootstrap da produção: cada área do fórum ganha o tópico de boas-vindas fixado (assinado por "Equipe Made by Sweden") e as páginas Sobre e Contato com os textos novos, se ainda não existirem (o staging já tinha as páginas do seed; para ver o texto novo da Sobre, edite-a no painel ou me peça para trocar).

- Fórum: abra algumas áreas (Apresentações, uma de modelo, uma técnica) e leia o tópico de boas-vindas.
- Painel → **Erros**: deve estar vazio (ou mostrar algo que precise de atenção).
- `/api/health` no endereço do staging: `{"ok":true,...}`.
- O passo a passo do lançamento está em `docs/LANCAMENTO.md` e o dia a dia em `docs/GUIA-OPERACAO.md`.
