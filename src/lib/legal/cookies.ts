import { doc, h2, type LegalText, p, para, ul } from "./build";

/** Política de cookies. RASCUNHO para revisão (regra 8). Informativa (não exige aceite). */
export const cookies: LegalText = {
  slug: "cookies",
  title: "Política de cookies",
  description: "Os cookies e o armazenamento no navegador que o Made by Sweden usa, e para quê.",
  body: doc(
    p(
      "Cookies são pequenos arquivos que o site guarda no seu navegador. O Made by Sweden usa os necessários para funcionar e, só se você permitir, cookies de estatística do Google Analytics. Não há cookies de publicidade.",
    ),

    h2("1. Necessários"),
    ul([
      "Sessão de login: mantém você conectado depois de entrar. Some quando você sai da conta ou quando a sessão expira.",
      "Segurança: a verificação contra robôs (Cloudflare Turnstile), no cadastro e na primeira publicação, pode usar cookies próprios para funcionar.",
    ]),
    p("Sem eles não é possível entrar na conta. Por isso não pedem consentimento."),

    h2("2. Guardado no seu navegador"),
    ul([
      "Tema claro ou escuro, se você escolher um.",
      "A sua escolha sobre as estatísticas (permitir ou recusar), para não perguntar de novo.",
      "Rascunhos do que você está escrevendo no fórum, até você enviar (apagados em 30 dias).",
    ]),
    p("Isso fica só no seu aparelho e não é enviado ao site."),

    h2("3. Estatísticas (só com o seu consentimento)"),
    p(
      "Com a sua permissão, o site carrega o Google Analytics para contar visitas e saber quais páginas são mais lidas. Ele grava os cookies _ga e _ga_<código>, que duram até 2 anos, e envia ao Google o endereço da página, o navegador, o aparelho e uma localização aproximada. O Google Analytics não recebe seu nome, e-mail nem perfil, e não é usado para publicidade.",
    ),
    p(
      'Antes da sua escolha, nada disso é carregado. O painel da equipe e os links de confirmação de e-mail nunca carregam as estatísticas. Para mudar de ideia, use "Preferências de cookies" no rodapé: ao recusar, os cookies do Google Analytics são apagados.',
    ),

    h2("4. Como apagar"),
    para(
      "Você pode apagar cookies e dados do site nas configurações do navegador; isso desconecta a sua conta. Mais sobre os seus dados na ",
      { text: "Política de privacidade", href: "/privacidade" },
      ".",
    ),
  ),
};
