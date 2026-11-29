/**
 * Account e-mails (D-72). Sent through the no-reply mailbox's SMTP and always
 * logged in mbs.email_outbox. Without SMTP (development, tests, a staging
 * without the mailbox) the e-mail is only logged; the text is kept only in demo
 * mode, so tests and the staging review can follow the links.
 */
import nodemailer from "nodemailer";
import type postgres from "postgres";

type Sql = postgres.Sql | postgres.TransactionSql;

export interface EmailMessage {
  to: string;
  /** What it is, for the log: "signup", "recovery", "magiclink", "admin-login"… */
  kind: string;
  subject: string;
  text: string;
  html?: string;
}

export type Mailer = (message: EmailMessage) => Promise<void>;

export interface SmtpAccount {
  host: string;
  port: number;
  user: string;
  password: string;
  fromName?: string;
}

export function smtpMailer(account: SmtpAccount): Mailer {
  const transport = nodemailer.createTransport({
    host: account.host,
    port: account.port,
    secure: account.port === 465,
    auth: { user: account.user, pass: account.password },
  });
  return async (message) => {
    await transport.sendMail({
      from: `"${account.fromName ?? "Made by Sweden"}" <${account.user}>`,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  };
}

/** Sends (or only logs) one e-mail. Returns false when sending failed. */
export async function sendEmail(
  sql: Sql,
  message: EmailMessage,
  options: { mailer: Mailer | null; keepBody: boolean },
): Promise<boolean> {
  let status: "sent" | "failed" | "logged" = "logged";
  let error: string | null = null;
  if (options.mailer) {
    try {
      await options.mailer(message);
      status = "sent";
    } catch (e) {
      status = "failed";
      error = (e instanceof Error ? e.message : String(e)).slice(0, 500);
    }
  }
  await sql`
    insert into mbs.email_outbox (to_address, kind, subject, status, error, body_text)
    values (${message.to}, ${message.kind}, ${message.subject}, ${status}, ${error},
      ${options.keepBody ? message.text : null})`;
  return status !== "failed";
}
