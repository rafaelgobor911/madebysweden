import { CONTROLLER, doc, DOCUMENT_TOKEN, h2, type LegalText, p, para, ul } from "./build";

/**
 * Política de privacidade (LGPD, Lei 13.709/2018). RASCUNHO para revisão de
 * advogado (regra 8). Descreve o que o sistema faz hoje; os trechos entre
 * colchetes precisam ser completados pelo Rafa ou pelo advogado.
 */
export const privacidade: LegalText = {
  slug: "privacidade",
  title: "Política de privacidade",
  description:
    "Quais dados o Made by Sweden guarda, para quê, com quem compartilha e como você controla tudo.",
  body: doc(
    para(
      "Esta política explica como o Made by Sweden (madebysweden.com.br) trata dados pessoais, de acordo com a Lei Geral de Proteção de Dados (LGPD). O controlador é ",
      { bold: `${CONTROLLER.name} (${DOCUMENT_TOKEN})` },
      ". Encarregado pelo tratamento de dados: ",
      { bold: `${CONTROLLER.name}, ${CONTROLLER.email}` },
      ".",
    ),
    p(
      "A regra da casa é guardar o mínimo: só o que é preciso para a conta, o fórum e a segurança do site.",
    ),

    h2("1. Quais dados guardamos"),
    ul([
      "Conta: e-mail e senha. A senha nunca fica visível para nós: ela é guardada cifrada pelo provedor de login.",
      "Perfil: nome, apelido, e, se você quiser, cidade/UF, foto e uma apresentação curta.",
      "Garagem, se você quiser: modelo, ano, versão, cor, quilometragem e fotos dos seus carros.",
      "Participação: tópicos, respostas, imagens enviadas ao fórum, reações, tópicos e áreas que você segue, notificações e denúncias que você fizer.",
      "Classificados, se você anunciar: o anúncio (título, descrição, preço, cidade/UF, fotos e modelos em que a peça serve) e o contato que você informar no anúncio (WhatsApp e/ou e-mail).",
      "Preferências de e-mail e o registro de quais versões destes textos você aceitou, e quando.",
      "Moderação: denúncias sobre o seu conteúdo e advertências, suspensões ou banimentos aplicados à conta.",
      "Estatísticas de audiência, só se você permitir no aviso de cookies: páginas vistas, navegador, aparelho e localização aproximada, pelo Google Analytics (detalhes na Política de cookies).",
      "Segurança: para limitar tentativas de login e conter spam, usamos uma impressão do seu IP e do seu e-mail transformada por uma função irreversível (hash com sal). Não guardamos o IP em si nessas tabelas.",
    ]),
    p(
      "Fotos enviadas ao site têm os metadados removidos, inclusive a localização (GPS) e o modelo do aparelho.",
    ),
    p(
      "[A definir com o advogado: o Marco Civil da Internet (art. 15) pode exigir a guarda dos registros de acesso à aplicação, com IP, data e hora, por 6 meses. Se for o caso, esta seção deve dizer onde e por quanto tempo eles ficam.]",
    ),

    h2("2. Para que usamos"),
    ul([
      "Criar e manter a sua conta e mostrar o seu perfil público (execução do contrato, art. 7º, V).",
      "Publicar o que você escreve no fórum e nos classificados e avisar sobre respostas, menções e soluções (execução do contrato).",
      "Mandar e-mails de conta (confirmação, troca de senha, link de acesso), que sempre chegam, e os que você escolheu receber (consentimento, art. 7º, I, que você pode retirar nas preferências).",
      "Proteger o site contra spam, robôs e abusos e moderar o fórum (legítimo interesse, art. 7º, IX).",
      'Medir a audiência do site com o Google Analytics, só se você permitir (consentimento, art. 7º, I, que você retira em "Preferências de cookies", no rodapé).',
      "Cumprir obrigações legais e atender ordens de autoridades (art. 7º, II).",
    ]),
    p("Não vendemos dados pessoais e não usamos os seus dados para publicidade direcionada."),

    h2("3. O que é público"),
    p(
      "Apelido, nome, cidade/UF, foto, apresentação, garagem, data de entrada, nível na comunidade e o que você publica no fórum ficam visíveis para qualquer visitante. O seu e-mail nunca é mostrado. Quem reagiu a um post não é público; só o número de reações. Os anúncios de peças também são públicos, mas o contato do anúncio (WhatsApp e/ou e-mail) só aparece para quem tem conta no site.",
    ),

    h2("4. Com quem compartilhamos"),
    p("Usamos fornecedores que tratam dados em nosso nome, só para o que o site precisa:"),
    ul([
      "Supabase: banco de dados, login e armazenamento de fotos.",
      "Vercel: hospedagem do site.",
      "Hostinger: envio dos e-mails do site.",
      "Cloudflare (Turnstile): verificação contra robôs no cadastro e na primeira publicação.",
      "Google (Google Analytics): estatísticas de audiência, só com o seu consentimento.",
    ]),
    p(
      "Alguns desses fornecedores guardam dados fora do Brasil. Nesses casos, a transferência segue o art. 33 da LGPD [a confirmar com o advogado: cláusulas contratuais dos fornecedores e regiões dos servidores].",
    ),
    p(
      "Conta única com o Buy My Volvo: o login (e-mail e senha) é o mesmo nos dois sites, no mesmo provedor. Cada site guarda separadamente os dados do seu perfil; o Made by Sweden não acessa os dados que você tem no Buy My Volvo.",
    ),

    h2("5. Por quanto tempo"),
    ul([
      "Enquanto a sua conta existir.",
      "Ao excluir a conta, apagamos na hora o perfil, a garagem, as fotos, as imagens do fórum, as preferências, as notificações e o registro de e-mails. Tópicos e respostas ficam como arquivo da comunidade, sem o seu nome (“usuário removido”).",
      "O login é o mesmo do Buy My Volvo e não é apagado junto; para apagá-lo também, fale com a equipe.",
      "Anúncios saem do ar ao expirar (o prazo aparece no anúncio e pode ser renovado). Você pode excluir um anúncio quando quiser, e excluir a conta apaga todos, com as fotos e o contato.",
      "Imagens enviadas ao editor e nunca publicadas são apagadas em 24 horas.",
      "Registros de moderação e de segurança ficam pelo tempo necessário para evitar abusos [prazo a definir com o advogado].",
    ]),

    h2("6. Seus direitos"),
    p("Pela LGPD (art. 18), você pode, a qualquer momento:"),
    ul([
      "confirmar que tratamos seus dados e acessá-los: em Minha conta → Meus dados → Baixar meus dados (arquivo JSON, que também serve para levar seus dados a outro serviço);",
      "corrigir dados: em Editar perfil e Minha garagem;",
      "apagar seus dados: em Minha conta → Meus dados → Excluir minha conta;",
      "retirar o consentimento para e-mails: em Preferências de e-mail;",
      "pedir informação sobre com quem compartilhamos e reclamar à Autoridade Nacional de Proteção de Dados (ANPD).",
    ]),
    p(`Para qualquer outro pedido: ${CONTROLLER.email}.`),

    h2("7. Cookies"),
    para(
      "Usamos só o necessário para o site funcionar (manter você conectado) e guardamos no seu navegador a preferência de tema e os rascunhos do fórum. Detalhes na ",
      { text: "Política de cookies", href: "/cookies" },
      ".",
    ),

    h2("8. Segurança"),
    p(
      "O site usa conexão cifrada (HTTPS), acesso restrito ao banco de dados, senhas cifradas pelo provedor de login e registro das ações da equipe. Nenhum sistema é infalível; se acontecer um incidente que possa trazer risco a você, avisaremos você e a ANPD.",
    ),

    h2("9. Idade mínima"),
    p(
      "Contas são para maiores de 18 anos. Se soubermos de uma conta de menor de idade, ela será excluída.",
    ),

    h2("10. Mudanças"),
    p(
      "Quando esta política mudar, a data da versão no topo da página muda e quem tem conta é convidado a aceitar a nova versão.",
    ),
  ),
};
