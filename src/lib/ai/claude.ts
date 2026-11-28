/**
 * One structured-output call to Claude (D-58). Structured outputs guarantee the
 * JSON shape; Zod validates again, and a second attempt covers a truncated or
 * invalid answer. The system prompt is cached (cache_control), since it repeats
 * on every call. Models with server-side fallback get it, so a rare safety
 * refusal is retried on another model inside the same call.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

import { addUsage, emptyUsage, type TokenUsage } from "./cost";

/** The part of the SDK client used here (tests pass a stub). */
export type ParseClient = Pick<Anthropic["beta"]["messages"], "parse">;

export class AiError extends Error {
  constructor(
    readonly code: "refusal" | "invalid_output",
    message: string,
    readonly usage: TokenUsage,
  ) {
    super(message);
    this.name = "AiError";
  }
}

/** Models that accept the `fallbacks` parameter (see the claude-api reference). */
const SERVER_FALLBACK_MODELS = new Set([
  "claude-fable-5-2",
  "claude-fable-5-1",
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
]);

const usageOf = (u: Anthropic.Beta.BetaUsage): TokenUsage => ({
  inputTokens: u.input_tokens,
  outputTokens: u.output_tokens,
  cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
  cacheReadTokens: u.cache_read_input_tokens ?? 0,
});

export interface StructuredCall<S extends z.ZodType> {
  model: string;
  /** Stable instructions first; the last block is the cache breakpoint. */
  system: string[];
  user: string;
  schema: S;
  maxTokens?: number;
  effort?: "low" | "medium" | "high";
  maxAttempts?: number;
}

export interface StructuredResult<T> {
  output: T;
  /** The model that answered (a fallback model when the first one declined). */
  model: string;
  usage: TokenUsage;
  attempts: number;
}

export async function structuredCall<S extends z.ZodType>(
  client: ParseClient,
  call: StructuredCall<S>,
): Promise<StructuredResult<z.infer<S>>> {
  const maxAttempts = call.maxAttempts ?? 2;
  const fallback = SERVER_FALLBACK_MODELS.has(call.model);
  let usage = emptyUsage();
  let lastProblem = "sem resposta";

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await client.parse({
      model: call.model,
      max_tokens: call.maxTokens ?? 16000,
      ...(fallback
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
      output_config: {
        effort: call.effort ?? "medium",
        format: betaZodOutputFormat(call.schema),
      },
      system: call.system.map((text, i) => ({
        type: "text" as const,
        text,
        ...(i === call.system.length - 1 ? { cache_control: { type: "ephemeral" as const } } : {}),
      })),
      messages: [{ role: "user", content: call.user }],
    });
    usage = addUsage(usage, usageOf(response.usage));

    if (response.stop_reason === "refusal") {
      throw new AiError("refusal", "O modelo recusou processar este texto.", usage);
    }
    if (response.stop_reason === "max_tokens") {
      lastProblem = "resposta cortada (max_tokens)";
      continue;
    }
    const checked = call.schema.safeParse(response.parsed_output);
    if (checked.success) {
      return { output: checked.data, model: response.model, usage, attempts: attempt };
    }
    lastProblem = checked.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
  }
  throw new AiError("invalid_output", `Resposta inválida do modelo: ${lastProblem}`, usage);
}
