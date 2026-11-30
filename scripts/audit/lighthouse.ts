/**
 * Lighthouse (mobile) on the main pages, against a running server (plan, Phase 8).
 *
 *   npm run audit:lighthouse -- [base URL] [output dir]
 *
 * Defaults: http://localhost:3200 and .data/lighthouse. Run it against a production
 * build (`npm run build` + `npm start`) with NEXT_PUBLIC_ALLOW_INDEXING=true, or the
 * SEO score counts the pre-launch noindex. Uses the browser in CHROME_PATH (in the
 * Claude Code cloud: /opt/pw-browsers/chromium). Each page runs 3 times and the
 * median performance run is kept (Lighthouse varies between runs).
 */
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export const PAGES: [name: string, path: string][] = [
  ["Início", "/"],
  ["Notícia", "/noticias/volvo-cars-treina-robos-humanoides-hexagon-ghent"],
  ["Matéria", "/materias/xc60-t8-usado-o-que-observar"],
  ["Guia", "/guias/erad-t8-quando-trocar-o-fluido"],
  ["Hub do modelo", "/modelos/xc60"],
  ["Fórum", "/forum"],
  ["Tópico", "/forum/t/barulho-no-erad-do-xc60-t8-2019-1042"],
  ["Peças", "/pecas"],
  ["Anúncio", "/pecas/rodas-20-originais-com-pneus-xc90-2-geracao-2300"],
];

const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"] as const;
const RUNS = 3;

interface Report {
  categories: Record<(typeof CATEGORIES)[number], { score: number | null }>;
  audits: Record<
    string,
    { score: number | null; title: string; displayValue?: string; scoreDisplayMode: string }
  >;
}

async function lighthouse(url: string, out: string): Promise<Report> {
  await run(
    "npx",
    [
      "-y",
      "lighthouse@12.8.2",
      url,
      "--quiet",
      "--form-factor=mobile",
      `--only-categories=${CATEGORIES.join(",")}`,
      "--chrome-flags=--headless=new --no-sandbox",
      "--output=json",
      `--output-path=${out}`,
    ],
    { maxBuffer: 64 * 1024 * 1024, timeout: 180_000 },
  );
  return JSON.parse(await readFile(out, "utf8")) as Report;
}

const pct = (score: number | null | undefined) =>
  score === null || score === undefined ? "–" : String(Math.round(score * 100));

async function main() {
  const base = (process.argv[2] ?? "http://localhost:3200").replace(/\/+$/, "");
  const dir = process.argv[3] ?? path.join(process.cwd(), ".data", "lighthouse");
  await mkdir(dir, { recursive: true });
  const rows: string[] = [];
  const problems: string[] = [];
  for (const [name, page] of PAGES) {
    const reports: Report[] = [];
    for (let i = 0; i < RUNS; i++) {
      const slug = page === "/" ? "home" : page.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
      reports.push(await lighthouse(`${base}${page}`, path.join(dir, `${slug}-${i + 1}.json`)));
    }
    reports.sort(
      (a, b) => (a.categories.performance.score ?? 0) - (b.categories.performance.score ?? 0),
    );
    const r = reports[Math.floor(RUNS / 2)]!;
    const metric = (id: string) => r.audits[id]?.displayValue?.replace(/\s/g, " ") ?? "–";
    rows.push(
      `| ${name} | ${CATEGORIES.map((c) => pct(r.categories[c].score)).join(" | ")} | ${metric(
        "largest-contentful-paint",
      )} | ${metric("total-blocking-time")} | ${metric("cumulative-layout-shift")} |`,
    );
    for (const [id, a] of Object.entries(r.audits)) {
      if (a.scoreDisplayMode === "binary" || a.scoreDisplayMode === "numeric") {
        if (a.score !== null && a.score < 0.9) {
          problems.push(
            `${name}: ${id} (${pct(a.score)}) ${a.title}${a.displayValue ? `: ${a.displayValue}` : ""}`,
          );
        }
      }
    }
    console.error(`• ${name}: ${CATEGORIES.map((c) => pct(r.categories[c].score)).join(" / ")}`);
  }
  const table = [
    "| Página | Desempenho | Acessibilidade | Boas práticas | SEO | LCP | TBT | CLS |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ...rows,
  ].join("\n");
  await writeFile(
    path.join(dir, "summary.md"),
    `${table}\n\n## Abaixo de 90\n\n${problems.map((p) => `- ${p}`).join("\n")}\n`,
  );
  console.log(table);
  console.log(`\n${problems.length} audits below 90 (details in ${path.join(dir, "summary.md")})`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
