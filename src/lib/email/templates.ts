/**
 * Account e-mails in Portuguese: plain text first (it always works), with a
 * simple HTML version in the site's colors. Links are absolute.
 */
import type { EmailMessage } from "./send";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function html(lines: string[], button: { label: string; href: string }, footer: string) {
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#ffffff;color:#14171a;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="font-size:13px;margin:0 0 4px;opacity:.7">Made by</p>
<p style="font-size:22px;font-weight:800;margin:0 0 24px">Sweden</p>
${lines.map((l) => `<p style="font-size:16px;line-height:1.5;margin:0 0 16px">${esc(l)}</p>`).join("\n")}
<p style="margin:24px 0"><a href="${esc(button.href)}" style="display:inline-block;background:#1f5a46;color:#ffffff;font-weight:700;text-decoration:none;padding:12px 20px">${esc(button.label)}</a></p>
<p style="font-size:13px;line-height:1.5;color:#5b6168;margin:0 0 8px">Se o botão não funcionar, copie este endereço no navegador:<br>${esc(button.href)}</p>
<p style="font-size:13px;line-height:1.5;color:#5b6168;margin:24px 0 0">${esc(footer)}</p>
</div></body></html>`;
}

const FOOTER =
  "Você recebeu este e-mail porque alguém usou este endereço no Made by Sweden. Se não foi você, ignore: nada muda na sua conta.";

function build(
  to: string,
  kind: string,
  subject: string,
  lines: string[],
  button: { label: string; href: string },
  validity: string,
): EmailMessage {
  const all = [...lines, validity];
  return {
    to,
    kind,
    subject,
    text: [...all, "", `${button.label}: ${button.href}`, "", FOOTER, "", "Made by Sweden"].join(
      "\n",
    ),
    html: html(all, button, FOOTER),
  };
}

export const confirmSignupEmail = (to: string, name: string, link: string) =>
  build(
    to,
    "signup",
    "Confirme seu e-mail no Made by Sweden",
    [`Olá, ${name}!`, "Falta só confirmar o seu e-mail para ativar a sua conta no Made by Sweden."],
    { label: "Confirmar e-mail", href: link },
    "O link vale por 24 horas.",
  );

export const recoveryEmail = (to: string, link: string) =>
  build(
    to,
    "recovery",
    "Crie uma nova senha no Made by Sweden",
    [
      "Recebemos um pedido para trocar a senha da sua conta.",
      "Use o botão abaixo para criar uma nova senha.",
    ],
    { label: "Criar nova senha", href: link },
    "O link vale por 1 hora e só funciona uma vez.",
  );

export const magicLinkEmail = (to: string, link: string) =>
  build(
    to,
    "magiclink",
    "Seu link de acesso ao Made by Sweden",
    ["Use o botão abaixo para entrar no Made by Sweden, sem senha."],
    { label: "Entrar no Made by Sweden", href: link },
    "O link vale por 1 hora e só funciona uma vez.",
  );

export const adminLoginEmail = (to: string, link: string) =>
  build(
    to,
    "admin-login",
    "Entrar no painel do Made by Sweden",
    ["Use o botão abaixo para entrar no painel do Made by Sweden."],
    { label: "Entrar no painel", href: link },
    "O link vale por 1 hora e só funciona uma vez.",
  );

// --- Forum notifications (Phase 5) ------------------------------------------------------

export interface NotificationLine {
  /** "marina.c respondeu em" */
  lead: string;
  title: string;
  url: string;
  excerpt: string;
}

/** Instant e-mail (replies, mentions, solution) or the daily digest of followed topics. */
export function forumNotificationsEmail(
  to: string,
  name: string,
  items: NotificationLine[],
  options: { digest: boolean; inboxUrl: string; preferencesUrl: string },
): EmailMessage {
  const subject = options.digest
    ? `Resumo do dia no fórum: ${items.length} ${items.length === 1 ? "novidade" : "novidades"}`
    : items.length === 1
      ? items[0]!.title
        ? `${items[0]!.lead} "${items[0]!.title}"`
        : items[0]!.lead
      : `${items.length} novidades no fórum do Made by Sweden`;
  const intro = options.digest
    ? `Olá, ${name}! Veja o que aconteceu nos tópicos e áreas que você segue.`
    : `Olá, ${name}!`;
  const footer = `Você recebe este e-mail porque escolheu ser avisado sobre o fórum. Para mudar, acesse ${options.preferencesUrl}`;
  const text = [
    intro,
    "",
    ...items.flatMap((i) => [
      `${i.lead} "${i.title}"`,
      i.excerpt ? `"${i.excerpt}"` : "",
      i.url,
      "",
    ]),
    `Todas as notificações: ${options.inboxUrl}`,
    "",
    footer,
    "",
    "Made by Sweden",
  ].join("\n");
  const list = items
    .map(
      (i) => `<li style="margin:0 0 20px">
<p style="font-size:15px;margin:0 0 4px">${esc(i.lead)} <a href="${esc(i.url)}" style="color:#1f5a46;font-weight:700">${esc(i.title || "ver")}</a></p>
${i.excerpt ? `<p style="font-size:14px;line-height:1.5;color:#5b6168;margin:0">${esc(i.excerpt)}</p>` : ""}
</li>`,
    )
    .join("\n");
  const body = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#ffffff;color:#14171a;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="font-size:13px;margin:0 0 4px;opacity:.7">Made by</p>
<p style="font-size:22px;font-weight:800;margin:0 0 24px">Sweden</p>
<p style="font-size:16px;line-height:1.5;margin:0 0 20px">${esc(intro)}</p>
<ul style="list-style:none;padding:0;margin:0">${list}</ul>
<p style="margin:24px 0"><a href="${esc(options.inboxUrl)}" style="display:inline-block;background:#1f5a46;color:#ffffff;font-weight:700;text-decoration:none;padding:12px 20px">Ver notificações</a></p>
<p style="font-size:13px;line-height:1.5;color:#5b6168;margin:24px 0 0">${esc(footer)}</p>
</div></body></html>`;
  return {
    to,
    kind: options.digest ? "forum-digest" : "forum-notification",
    subject,
    text,
    html: body,
  };
}

/** Summary of new server errors for the admins (report-errors job, Phase 9). */
export function errorsReportEmail(
  to: string,
  items: { message: string; where: string; count: number }[],
  panelUrl: string,
): EmailMessage {
  const subject = `${items.length} ${items.length === 1 ? "erro novo" : "erros novos"} no Made by Sweden`;
  const lines = items.map((i) => `• ${i.where} (${i.count}×): ${i.message}`);
  const intro =
    "O servidor registrou erros desde o último aviso. Os detalhes estão no painel, em Erros.";
  return {
    to,
    kind: "errors-report",
    subject,
    text: [intro, "", ...lines, "", `Painel: ${panelUrl}`, "", "Made by Sweden"].join("\n"),
    html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#ffffff;color:#14171a;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="font-size:16px;line-height:1.5;margin:0 0 16px">${esc(intro)}</p>
<ul style="font-size:14px;line-height:1.5;padding-left:20px;margin:0 0 16px">${items
      .map((i) => `<li><strong>${esc(i.where)}</strong> (${i.count}×): ${esc(i.message)}</li>`)
      .join("")}</ul>
<p style="margin:24px 0"><a href="${esc(panelUrl)}" style="display:inline-block;background:#1f5a46;color:#ffffff;font-weight:700;text-decoration:none;padding:12px 20px">Abrir no painel</a></p>
</div></body></html>`,
  };
}
