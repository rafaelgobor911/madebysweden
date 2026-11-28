import "server-only";

/**
 * The outside world of the pipeline, built from the environment. Each piece is
 * optional: a missing key turns that step off with a clear message instead of
 * failing every run.
 */
import Anthropic from "@anthropic-ai/sdk";

import type { ServerEnv } from "@/lib/env/schema";
import { mediaStorage } from "@/lib/media/storage";
import { site } from "@/lib/site";

import { RELEASE_IMAGE_MAX_BYTES } from "./draft";
import type { ReadReleasesDeps } from "./ingest";
import { openImapMailbox } from "./mailbox";
import { smtpNotifier } from "./notify";
import type { TranslateDeps } from "./pipeline";
import { translateRelease } from "./translate";

/** Images are only fetched from the press office's media host (the e-mail is untrusted input). */
const IMAGE_HOSTS = new Set(["mb.cision.com"]);

export async function fetchPressImage(url: string): Promise<Buffer> {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !IMAGE_HOSTS.has(parsed.hostname)) {
    throw new Error(`endereço de imagem não permitido: ${parsed.hostname}`);
  }
  const res = await fetch(parsed, { signal: AbortSignal.timeout(30_000), redirect: "error" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (!(res.headers.get("content-type") ?? "").startsWith("image/")) {
    throw new Error("o endereço não devolveu uma imagem");
  }
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > RELEASE_IMAGE_MAX_BYTES) throw new Error("imagem grande demais");
  const data = Buffer.from(await res.arrayBuffer());
  if (data.byteLength > RELEASE_IMAGE_MAX_BYTES) throw new Error("imagem grande demais");
  return data;
}

export function anthropicClient(env: ServerEnv) {
  return env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }) : null;
}

export function readDeps(env: ServerEnv): ReadReleasesDeps | null {
  const { RELEASES_MAIL_USER: user, RELEASES_MAIL_PASSWORD: password } = env;
  if (!user || !password) return null;
  return {
    openMailbox: () =>
      openImapMailbox({
        host: env.RELEASES_IMAP_HOST,
        port: env.RELEASES_IMAP_PORT,
        user,
        password,
      }),
  };
}

export function translateDeps(env: ServerEnv): TranslateDeps {
  const client = anthropicClient(env);
  const model = env.ANTHROPIC_MODEL_TRANSLATION;
  const { RELEASES_MAIL_USER: user, RELEASES_MAIL_PASSWORD: password } = env;
  const to = env.RELEASES_NOTIFY_TO.length ? env.RELEASES_NOTIFY_TO : env.ADMIN_EMAILS;
  return {
    translate: client
      ? (release, context) =>
          translateRelease(release, context, { client: client.beta.messages, model })
      : null,
    model,
    fetchImage: fetchPressImage,
    storage: mediaStorage(),
    notify:
      user && password && to.length
        ? smtpNotifier(
            { host: env.RELEASES_SMTP_HOST, port: env.RELEASES_SMTP_PORT, user, password },
            to,
            site.url,
          )
        : null,
  };
}
