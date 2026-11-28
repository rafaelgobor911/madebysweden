/**
 * "New drafts to review" e-mail, sent through the releases mailbox's own SMTP
 * account (Hostinger), so no other e-mail service is needed for Phase 3 (D-60).
 */
import nodemailer from "nodemailer";

import type { DraftNotice } from "./pipeline";

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  password: string;
}

export function draftsEmail(drafts: DraftNotice[], siteUrl: string) {
  const subject =
    drafts.length === 1
      ? `Press release para revisar: ${drafts[0]!.title}`
      : `${drafts.length} press releases para revisar`;
  const lines = drafts.map(
    (d) =>
      `- ${d.title}\n  Original: ${d.originalTitle}\n  Revisar: ${siteUrl}/admin/releases/${d.releaseId}`,
  );
  const text = [
    drafts.length === 1
      ? "Um press release chegou e virou rascunho. Ele não foi publicado: revise e publique no painel."
      : "Press releases chegaram e viraram rascunhos. Nenhum foi publicado: revise e publique no painel.",
    "",
    ...lines,
    "",
    "Made by Sweden",
  ].join("\n");
  return { subject, text };
}

export function smtpNotifier(config: SmtpConfig, to: string[], siteUrl: string) {
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.user, pass: config.password },
  });
  return async (drafts: DraftNotice[]) => {
    const { subject, text } = draftsEmail(drafts, siteUrl);
    await transport.sendMail({ from: `"Made by Sweden" <${config.user}>`, to, subject, text });
  };
}
