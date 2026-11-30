import { CONTROLLER, doc, DOCUMENT_TOKEN, h2, type LegalText, p, para, ul } from "./build";

/**
 * Termos de uso. RASCUNHO para revisão de advogado (regra 8). Os trechos entre
 * colchetes são dados que o Rafa ou o advogado precisam completar.
 */
export const termos: LegalText = {
  slug: "termos",
  title: "Termos de uso",
  description: "As regras para usar o Made by Sweden: conta, conteúdo, fórum e responsabilidades.",
  body: doc(
    para(
      "Estes termos valem para quem usa o Made by Sweden (madebysweden.com.br), mantido por ",
      { bold: `${CONTROLLER.name} (${DOCUMENT_TOKEN})` },
      ". Ao criar uma conta, você declara que leu e aceita estes termos, a ",
      { text: "Política de privacidade", href: "/privacidade" },
      " e as ",
      { text: "Regras do fórum", href: "/regras-do-forum" },
      ".",
    ),

    h2("1. O que é o Made by Sweden"),
    p(
      "Um portal independente, feito por entusiastas, com notícias, matérias, guias técnicos, páginas por modelo, fórum e classificados de peças sobre carros Volvo no Brasil.",
    ),
    p(
      "O Made by Sweden não tem vínculo com a Volvo Car Corporation nem com a Volvo Car Brasil. Volvo e os nomes dos modelos são marcas dos seus titulares, citadas apenas de forma descritiva. Notícias baseadas em comunicados de imprensa trazem o crédito e o link da fonte original.",
    ),

    h2("2. Quem pode usar"),
    p(
      "Qualquer pessoa pode ler o site. Para criar uma conta, publicar no fórum ou anunciar peças, é preciso ter 18 anos ou mais e informar dados verdadeiros.",
    ),

    h2("3. Sua conta"),
    ul([
      "Cada pessoa pode ter uma conta. O apelido é público; o e-mail não.",
      "Você é responsável por manter sua senha em segredo e pelo que for feito com a sua conta.",
      "O acesso (e-mail e senha) é o mesmo do Buy My Volvo, site do mesmo ecossistema: trocar a senha em um vale para o outro. Os dados do perfil de cada site ficam separados.",
      "Você pode baixar os seus dados e excluir a sua conta a qualquer momento na área da conta.",
    ]),

    h2("4. O que você publica"),
    p(
      "Tópicos, respostas, fotos, informações da garagem e anúncios são de responsabilidade de quem publica. Ao publicar, você declara que tem o direito de usar o que enviou (por exemplo, fotos que você mesmo tirou) e concede ao Made by Sweden uma licença gratuita e não exclusiva para exibir, guardar e reproduzir esse conteúdo no site, enquanto ele estiver publicado.",
    ),
    p(
      "Quando a conta é excluída, o perfil, a garagem, as fotos e as imagens enviadas ao fórum são apagados. Tópicos e respostas permanecem como arquivo da comunidade, sem o nome de quem escreveu (aparecem como “usuário removido”), para que as conversas continuem fazendo sentido.",
    ),

    h2("5. Regras e moderação"),
    para(
      "O uso do fórum segue as ",
      { text: "Regras do fórum", href: "/regras-do-forum" },
      ". A equipe pode editar, ocultar ou remover conteúdo que as descumpra, e advertir, suspender ou banir contas, conforme a gravidade. Toda ação de moderação fica registrada. Se você discordar de uma decisão, fale com a equipe pelo contato abaixo.",
    ),

    h2("6. Informação técnica"),
    p(
      "Guias, matérias e respostas do fórum são informativos e não substituem a avaliação de uma oficina ou do manual do fabricante. Procedimentos em carros envolvem riscos; faça por sua conta e, na dúvida, procure um profissional. O Made by Sweden não garante que toda informação publicada pela comunidade esteja correta ou atualizada.",
    ),

    h2("7. Classificados e Buy My Volvo"),
    ul([
      "Os classificados de peças põem compradores e vendedores em contato. O Made by Sweden não participa da negociação, não intermedeia pagamentos e não garante peças, preços ou pessoas.",
      "Carros à venda ficam no Buy My Volvo, que tem termos próprios.",
    ]),

    h2("8. O que não é permitido"),
    ul([
      "Usar o site para atividades ilegais, golpes, spam ou publicidade não autorizada.",
      "Tentar acessar contas de outras pessoas, sobrecarregar o site ou contornar as medidas de segurança.",
      "Coletar dados de outros usuários de forma automatizada.",
      "Fingir ser outra pessoa, a equipe do site ou a Volvo.",
    ]),

    h2("9. Responsabilidade"),
    p(
      "O conteúdo publicado por usuários é de responsabilidade de quem o publicou. O Made by Sweden remove conteúdo ilícito quando tomar conhecimento dele pelos canais de denúncia ou por ordem judicial, nos termos do Marco Civil da Internet (Lei 12.965/2014). O site pode ficar fora do ar para manutenção ou por falhas técnicas, sem aviso prévio.",
    ),

    h2("10. Conteúdo do site"),
    p(
      "Os textos, o design e a marca Made by Sweden pertencem aos seus autores e ao site. Fotos de divulgação pertencem aos seus titulares e aparecem com crédito. Para reproduzir uma matéria, cite a fonte com link.",
    ),

    h2("11. Mudanças nestes termos"),
    p(
      "Quando estes termos mudarem, a data da versão no topo da página muda e quem tem conta é convidado a aceitar a nova versão para continuar participando.",
    ),

    h2("12. Lei e foro"),
    p(
      `Estes termos seguem a lei brasileira. Fica eleito o foro de ${CONTROLLER.forum}, ressalvado o direito do consumidor de propor ação no seu domicílio.`,
    ),

    h2("13. Contato"),
    p(`Dúvidas, pedidos e denúncias: ${CONTROLLER.email} ou pelo Instagram @madebysweden.br.`),
  ),
};
