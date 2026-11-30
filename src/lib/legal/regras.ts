import { doc, h2, type LegalText, p, para, ul } from "./build";

/** Regras do fórum. RASCUNHO para revisão (regra 8); aceitas no cadastro (plano 4.6). */
export const regras: LegalText = {
  slug: "regras-do-forum",
  title: "Regras do fórum",
  description:
    "Como participar do fórum do Made by Sweden: respeito, tópicos úteis, o que não pode e como funciona a moderação.",
  body: doc(
    p(
      "O fórum existe para donos e fãs de Volvo trocarem experiência. Estas regras valem para tópicos, respostas, perfis, fotos e anúncios.",
    ),

    h2("1. Respeito"),
    ul([
      "Discorde da ideia, nunca da pessoa. Sem ofensas, ironia agressiva, ameaças ou perseguição.",
      "Nada de preconceito ou discriminação por origem, cor, gênero, orientação, religião, deficiência ou qualquer outro motivo.",
      "Sem conteúdo sexual, violento ou ilegal.",
    ]),

    h2("2. Tópicos que ajudam"),
    ul([
      "Busque antes de perguntar: talvez alguém já tenha resolvido o mesmo problema.",
      "Escolha a área certa e um título específico (modelo, ano e o que acontece).",
      "Em perguntas técnicas, informe modelo, ano, motor e quilometragem. Quando resolver, marque a resposta que ajudou como solução.",
      "Um assunto por tópico. Atualizações do mesmo projeto vão no mesmo diário.",
    ]),

    h2("3. O que não pode"),
    ul([
      "Spam, correntes, golpes e links que não acrescentam à conversa.",
      "Propaganda de empresas, oficinas ou serviços sem autorização da equipe. Indicar uma oficina quando alguém pede é bem-vindo.",
      "Carros à venda: anuncie no Buy My Volvo. Peças e acessórios vão nos classificados do site.",
      "Dados pessoais de outras pessoas (telefone, endereço, documentos, placa ou chassi de carro alheio).",
      "Fotos e textos de terceiros sem permissão. Para notícias, cite a fonte com link.",
      "Contas falsas, várias contas da mesma pessoa ou fingir ser a equipe ou a Volvo.",
    ]),

    h2("4. Membros novos"),
    p(
      "Quem acabou de chegar começa se apresentando na área Apresentações: conte quem você é e qual é o seu Volvo. A equipe aprova a apresentação, normalmente em pouco tempo, e o fórum fica liberado. Para conter o spam, links para outros sites e mais imagens são liberados conforme a participação.",
    ),

    h2("5. Reputação"),
    p(
      "Quando alguém marca o seu post como “útil” ou a sua resposta como solução, você ganha pontos. Os pontos definem o seu nível na comunidade e liberam recursos, como postar links e anunciar peças.",
    ),

    h2("6. Denúncias e moderação"),
    ul([
      "Viu algo fora das regras? Use o botão Denunciar. A denúncia é anônima para quem foi denunciado.",
      "A equipe pode editar, ocultar ou remover conteúdo, e aplicar advertência, suspensão temporária ou banimento, conforme a gravidade e a repetição. Toda ação fica registrada.",
      "Conteúdo ilegal é removido assim que a equipe toma conhecimento.",
    ]),
    para(
      "Discordou de uma decisão? Fale com a equipe pelo contato em ",
      { text: "Contato", href: "/contato" },
      ". As regras completas de uso estão nos ",
      { text: "Termos de uso", href: "/termos" },
      ".",
    ),
  ),
};
