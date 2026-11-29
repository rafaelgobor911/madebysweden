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
