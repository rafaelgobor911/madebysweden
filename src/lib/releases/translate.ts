/**
 * Press release (English) → news story in Brazilian Portuguese, ready for an
 * editor's review. One structured-output call (src/lib/ai/claude.ts). The
 * instructions are fixed; the glossary and the site's categories, tags and
 * models go in a second system block, so the prompt stays cacheable while
 * they do not change.
 */
import { z } from "zod";

import { type ParseClient, type StructuredResult, structuredCall } from "@/lib/ai/claude";

import type { ReleaseBlock, ReleaseImage } from "./parse";

export const TranslationSchema = z.object({
  title: z.string(),
  dek: z.string(),
  seo_title: z.string(),
  seo_description: z.string(),
  blocks: z.array(z.object({ kind: z.enum(["paragraph", "heading"]), text: z.string() })),
  image_captions: z.array(z.string()),
  category: z.string(),
  tags: z.array(z.string()),
  models: z.array(z.string()),
  notes: z.string(),
});
export type Translation = z.infer<typeof TranslationSchema>;

export const TRANSLATION_INSTRUCTIONS = `Você é editor do Made by Sweden, portal brasileiro independente de entusiastas Volvo (sem vínculo com a Volvo Cars). Sua tarefa é transformar um press release da Volvo Cars, em inglês, numa notícia em português do Brasil, pronta para a revisão de um editor humano. Nada é publicado sem essa revisão.

Como escrever
- Português do Brasil, tom jornalístico, direto e natural, como numa redação brasileira. Nada de "tradutês": reescreva o que soaria traduzido. Por exemplo, "the programme is part of Volvo Cars' wider investment" vira "o programa faz parte de um investimento maior da Volvo Cars", não "o programa é parte do investimento mais amplo".
- Fidelidade: não acrescente fatos, números, opiniões nem contexto que não estejam no release, e não omita informação relevante. Se algo for ambíguo, traduza da forma mais conservadora e explique em notes.
- Estrutura: devolva um bloco traduzido para cada bloco do original, na mesma ordem e com o mesmo tipo (paragraph ou heading).
- Citações: traduza o que está entre aspas e mantenha a atribuição (nome e cargo). Cargos sem equivalente consagrado podem ficar em inglês (ex.: Chief Manufacturing Officer). Use aspas curvas “ ”.
- Nomes de modelos (EX30, XC60, V60 Cross Country), motorizações (T8, B5) e nomes de tecnologias da marca não se traduzem. Siga o glossário à risca: termos marcados "manter" ficam exatamente como estão; termos com tradução fixa usam sempre essa tradução.
- Números no padrão brasileiro: vírgula decimal e ponto de milhar (1,65 metro; 710.000 carros). Use unidades métricas; se o original trouxer milhas, polegadas, libras ou galões, converta e, se ajudar, mantenha o original entre parênteses.
- Dinheiro fica na moeda original (ex.: US$ 2 bilhões; 1,2 bilhão de coroas suecas). Nunca converta para reais.
- Datas por extenso no padrão brasileiro (26 de novembro de 2026); "first half of 2027" é "primeiro semestre de 2027".
- Títulos e subtítulos só com a primeira letra maiúscula (além de nomes próprios), nunca com Cada Palavra Maiúscula.

O que devolver
- title: título da notícia, informativo e atraente, com até 90 caracteres, sem sensacionalismo.
- dek: linha fina com uma ou duas frases (até 200 caracteres) que resumem a notícia.
- seo_title: até 60 caracteres. seo_description: até 155 caracteres.
- blocks: o texto, conforme as regras acima.
- image_captions: uma legenda curta em português para cada imagem listada, na mesma ordem. Se a legenda original for só um nome, descreva de forma neutra, sem inventar detalhes da foto.
- category: o slug da categoria da lista que melhor descreve a notícia, ou "" se nenhuma servir.
- tags: até 5 slugs da lista de tags que se aplicam. Nunca invente tags fora da lista.
- models: os ids da lista de modelos citados no release ou diretamente ligados a ele (pode ficar vazio).
- notes: observações para o editor, em português: termos duvidosos, números a conferir, trechos institucionais deixados de fora. "" se não houver.`;

export interface Glossary {
  term: string;
  translation: string | null;
  note: string | null;
}

export interface SiteTaxonomy {
  categories: { slug: string; name: string }[];
  tags: { slug: string; name: string }[];
  models: { id: string; name: string }[];
}

/** The second system block: changes only when the glossary or the taxonomy changes. */
export function contextBlock(glossary: Glossary[], taxonomy: SiteTaxonomy): string {
  const terms = [...glossary]
    .sort((a, b) => a.term.localeCompare(b.term, "en"))
    .map(
      (g) =>
        `- ${g.term} → ${g.translation ?? "manter"}${g.note ? ` (${g.note.replace(/\s+/g, " ")})` : ""}`,
    );
  return [
    "Glossário (termo → tradução):",
    ...(terms.length ? terms : ["(vazio)"]),
    "",
    "Categorias (slug: nome):",
    ...taxonomy.categories.map((c) => `- ${c.slug}: ${c.name}`),
    "",
    "Tags (slug: nome):",
    ...taxonomy.tags.map((t) => `- ${t.slug}: ${t.name}`),
    "",
    "Modelos (id: nome):",
    ...taxonomy.models.map((m) => `- ${m.id}: ${m.name}`),
  ].join("\n");
}

export interface ReleaseInput {
  title: string;
  releasedAt: Date | null;
  sourceName: string;
  blocks: ReleaseBlock[];
  images: ReleaseImage[];
}

export function userMessage(release: ReleaseInput): string {
  return [
    "Press release para transformar em notícia (JSON):",
    JSON.stringify(
      {
        source: release.sourceName,
        released_at: release.releasedAt?.toISOString().slice(0, 10) ?? null,
        title: release.title,
        blocks: release.blocks,
        images: release.images.map((img, i) => ({ index: i + 1, caption: img.caption ?? "" })),
      },
      null,
      2,
    ),
  ].join("\n");
}

export function translateRelease(
  release: ReleaseInput,
  context: { glossary: Glossary[]; taxonomy: SiteTaxonomy },
  options: { client: ParseClient; model: string },
): Promise<StructuredResult<Translation>> {
  return structuredCall(options.client, {
    model: options.model,
    system: [TRANSLATION_INSTRUCTIONS, contextBlock(context.glossary, context.taxonomy)],
    user: userMessage(release),
    schema: TranslationSchema,
    maxTokens: 16000,
    effort: "medium",
  });
}
