import { describe, expect, it } from "vitest";

import type { ParseClient } from "./claude";
import { SUGGEST_MAX_CHARS, suggestTaxonomy } from "./suggest";

describe("suggestTaxonomy", () => {
  it("sends the site's options and a bounded text, at low effort", async () => {
    const calls: Record<string, unknown>[] = [];
    const client = {
      async parse(params: Record<string, unknown>) {
        calls.push(params);
        return {
          stop_reason: "end_turn",
          parsed_output: { category: "mercado-brasil", tags: ["t8"], models: ["xc60"] },
          usage: { input_tokens: 10, output_tokens: 5 },
          model: params.model,
        };
      },
    } as unknown as ParseClient;

    const { output } = await suggestTaxonomy(
      { title: "XC60 T8 usado", dek: "", body: "x".repeat(SUGGEST_MAX_CHARS + 500) },
      {
        categories: [{ slug: "mercado-brasil", name: "Mercado Brasil" }],
        tags: [{ slug: "t8", name: "T8" }],
        models: [{ id: "xc60", name: "XC60" }],
      },
      { client, model: "claude-opus-5-5" },
    );
    expect(output).toEqual({ category: "mercado-brasil", tags: ["t8"], models: ["xc60"] });
    const call = calls[0] as {
      output_config: { effort: string };
      system: { text: string }[];
      messages: { content: string }[];
    };
    expect(call.output_config.effort).toBe("low");
    expect(call.system[1]!.text).toContain("- mercado-brasil: Mercado Brasil");
    expect(JSON.parse(call.messages[0]!.content).text).toHaveLength(SUGGEST_MAX_CHARS);
  });
});
