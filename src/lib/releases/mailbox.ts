/**
 * The releases mailbox. The pipeline only reads it (the mailbox is opened
 * read-only: nothing is marked, moved or deleted), so the editor can keep using
 * webmail as usual. Messages are told apart by Message-ID, not by \Seen.
 */
import { ImapFlow } from "imapflow";

export interface MailboxMessage {
  uid: number;
  messageId: string | null;
}

export interface Mailbox {
  /** Messages received since `since` (date only, as IMAP SEARCH works), oldest first. */
  list(since: Date): Promise<MailboxMessage[]>;
  /** The raw message (RFC 822). */
  source(uid: number): Promise<Buffer>;
  close(): Promise<void>;
}

export interface ImapConfig {
  host: string;
  port: number;
  user: string;
  password: string;
}

export async function openImapMailbox(config: ImapConfig): Promise<Mailbox> {
  const client = new ImapFlow({
    host: config.host,
    port: config.port,
    secure: config.port === 993,
    auth: { user: config.user, pass: config.password },
    logger: false,
  });
  await client.connect();
  await client.mailboxOpen("INBOX", { readOnly: true });
  return {
    async list(since) {
      const messages = await client.fetchAll({ since }, { uid: true, envelope: true });
      return messages
        .map((m) => ({ uid: m.uid, messageId: m.envelope?.messageId?.trim() || null }))
        .sort((a, b) => a.uid - b.uid);
    },
    async source(uid) {
      const message = await client.fetchOne(String(uid), { source: true }, { uid: true });
      if (!message || !message.source) throw new Error(`message ${uid} has no source`);
      return message.source;
    },
    async close() {
      await client.logout().catch(() => client.close());
    },
  };
}

/** A mailbox made of raw messages in memory (tests and local runs). */
export function memoryMailbox(raws: Buffer[], messageIds?: (string | null)[]): Mailbox {
  return {
    async list() {
      return raws.map((_, i) => ({ uid: i + 1, messageId: messageIds?.[i] ?? null }));
    },
    async source(uid) {
      const raw = raws[uid - 1];
      if (!raw) throw new Error(`message ${uid} not found`);
      return raw;
    },
    async close() {},
  };
}
