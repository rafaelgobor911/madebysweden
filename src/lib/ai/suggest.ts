/**
 * Suggests category, tags and models for a text (a post now, forum topics in
 * Phase 5). Classification only: the editor accepts or unchecks each one.
 */
import { z } from "zod";

import { type ParseClient, structuredCall } from "./claude";

export const SuggestionSchema = z.object({
  category: z.string(),
  tags: z.array(z.string()),
  models: z.array(z.string()),
});
export type Suggestion = z.infer<typeof SuggestionSchema>;

export const SUGGEST_INSTRUCTIONS = `Você classifica textos do Made by Sweden, portal brasileiro de entusiastas Volvo. Leia o título e o texto e escolha, só entre as opções listadas:
- category: o slug da categoria que melhor descreve o texto, ou "" se nenhuma servir;
- tags: até 5 slugs de tags que se aplicam de fato (nunca invente tags fora da lista);
- models: os ids dos modelos citados no texto ou de que ele trata diretamente (pode ficar vazio).
Na dúvida, deixe de fora: o editor prefere poucas sugestões certas a muitas duvidosas.`;

export interface TaxonomyOptions {
  categories: { slug: string; name: string }[];
  tags: { slug: string; name: string }[];
  models: { id: string; name: string }[];
}

export function optionsBlock(options: TaxonomyOptions): string {
  return [
    "Categorias (slug: nome):",
    ...options.categories.map((c) => `- ${c.slug}: ${c.name}`),
    "",
    "Tags (slug: nome):",
    ...options.tags.map((t) => `- ${t.slug}: ${t.name}`),
    "",
    "Modelos (id: nome):",
    ...options.models.map((m) => `- ${m.id}: ${m.name}`),
  ].join("\n");
}

/** Texts longer than this are classified by their beginning (a suggestion, not a translation). */
export const SUGGEST_MAX_CHARS = 20_000;

export function suggestTaxonomy(
  text: { title: string; dek: string; body: string },
  options: TaxonomyOptions,
  ai: { client: ParseClient; model: string },
) {
  const body = text.body.slice(0, SUGGEST_MAX_CHARS);
  return structuredCall(ai.client, {
    model: ai.model,
    system: [SUGGEST_INSTRUCTIONS, optionsBlock(options)],
    user: JSON.stringify({ title: text.title, dek: text.dek, text: body }),
    schema: SuggestionSchema,
    maxTokens: 2000,
    effort: "low",
  });
}
