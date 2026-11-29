import { doc, h2, type LegalText, p, para, ul } from "./build";

/** Política de cookies. RASCUNHO para revisão (regra 8). Informativa (não exige aceite). */
export const cookies: LegalText = {
  slug: "cookies",
  title: "Política de cookies",
  description: "Os cookies e o armazenamento no navegador que o Made by Sweden usa, e para quê.",
  body: doc(
    p(
      "Cookies são pequenos arquivos que o site guarda no seu navegador. Hoje o Made by Sweden usa só o necessário para funcionar. Não há cookies de publicidade nem de estatísticas.",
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
      "Rascunhos do que você está escrevendo no fórum, até você enviar (apagados em 30 dias).",
    ]),
    p("Isso fica só no seu aparelho e não é enviado ao site."),

    h2("3. Estatísticas, no futuro"),
    p(
      "Se o site passar a medir audiência, isso só acontecerá com o seu consentimento, pedido num aviso próprio, e esta página será atualizada.",
    ),

    h2("4. Como apagar"),
    para(
      "Você pode apagar cookies e dados do site nas configurações do navegador; isso desconecta a sua conta. Mais sobre os seus dados na ",
      { text: "Política de privacidade", href: "/privacidade" },
      ".",
    ),
  ),
};
