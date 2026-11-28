import { describe, expect, it } from "vitest";
import { z } from "zod";

import { AiError, type ParseClient, structuredCall } from "./claude";
import { estimateCostUsd } from "./cost";

const usage = {
  input_tokens: 100,
  output_tokens: 50,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 80,
};

function client(answers: { stop_reason: string; parsed_output: unknown }[]) {
  const calls: Record<string, unknown>[] = [];
  return {
    calls,
    client: {
      async parse(params: Record<string, unknown>) {
        calls.push(params);
        return { ...answers.shift()!, usage, model: params.model };
      },
    } as unknown as ParseClient,
  };
}

const schema = z.object({ answer: z.string() });

describe("structuredCall", () => {
  it("retries a truncated answer and adds up the tokens of both attempts", async () => {
    const { client: c, calls } = client([
      { stop_reason: "max_tokens", parsed_output: null },
      { stop_reason: "end_turn", parsed_output: { answer: "ok" } },
    ]);
    const result = await structuredCall(c, {
      model: "claude-opus-5-5",
      system: ["a", "b"],
      user: "u",
      schema,
    });
    expect(result).toMatchObject({ output: { answer: "ok" }, attempts: 2 });
    expect(result.usage).toEqual({
      inputTokens: 200,
      outputTokens: 100,
      cacheWriteTokens: 0,
      cacheReadTokens: 160,
    });
    expect(calls).toHaveLength(2);
  });

  it("throws on a refusal and on an answer that never validates", async () => {
    await expect(
      structuredCall(client([{ stop_reason: "refusal", parsed_output: null }]).client, {
        model: "claude-opus-5-5",
        system: ["a"],
        user: "u",
        schema,
      }),
    ).rejects.toMatchObject({ code: "refusal" });
    await expect(
      structuredCall(
        client([
          { stop_reason: "end_turn", parsed_output: { wrong: 1 } },
          { stop_reason: "end_turn", parsed_output: { wrong: 2 } },
        ]).client,
        { model: "claude-opus-5-5", system: ["a"], user: "u", schema },
      ),
    ).rejects.toBeInstanceOf(AiError);
  });

  it("asks for server-side fallback only on models that accept it", async () => {
    const opus = client([{ stop_reason: "end_turn", parsed_output: { answer: "ok" } }]);
    await structuredCall(opus.client, {
      model: "claude-opus-5-5",
      system: ["a"],
      user: "u",
      schema,
    });
    expect(opus.calls[0]).toMatchObject({
      fallbacks: "default",
      betas: ["server-side-fallback-2026-07-01"],
    });

    const haiku = client([{ stop_reason: "end_turn", parsed_output: { answer: "ok" } }]);
    await structuredCall(haiku.client, {
      model: "claude-haiku-5-5",
      system: ["a"],
      user: "u",
      schema,
    });
    expect(haiku.calls[0]).not.toHaveProperty("fallbacks");
    expect(haiku.calls[0]).not.toHaveProperty("betas");
  });

  it("caches only the last system block", async () => {
    const c = client([{ stop_reason: "end_turn", parsed_output: { answer: "ok" } }]);
    await structuredCall(c.client, {
      model: "claude-opus-5-5",
      system: ["fixed", "context"],
      user: "u",
      schema,
    });
    expect(c.calls[0]!.system).toEqual([
      { type: "text", text: "fixed" },
      { type: "text", text: "context", cache_control: { type: "ephemeral" } },
    ]);
  });
});

describe("estimateCostUsd", () => {
  it("prices known models and returns null for unknown ones", () => {
    const u = {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      cacheWriteTokens: 0,
      cacheReadTokens: 0,
    };
    expect(estimateCostUsd("claude-opus-5-5", u)).toBe(24);
    expect(estimateCostUsd("claude-haiku-5-5", u)).toBe(0.6);
    expect(estimateCostUsd("some-other-model", u)).toBeNull();
  });
});
