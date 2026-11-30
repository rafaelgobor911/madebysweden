/**
 * Compares our copy of Buy My Volvo's taxonomy (src/lib/taxonomy/bmv-data.ts) with
 * BMV's own src/lib/taxonomy/data.ts (D-09): model ids are the link between the
 * MBS hubs and the BMV listings, so a model, generation, engine or trim that
 * changed there must be copied here.
 *
 *   npm run taxonomy:check                      # downloads BMV's file (main branch)
 *   npm run taxonomy:check -- path/to/data.ts   # a local clone of the BMV
 *
 * Both files are read as data through the TypeScript syntax tree, never executed:
 * only literals (objects, arrays, strings, numbers, booleans, null) are accepted.
 * Exits with 1 when they differ.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

import ts from "typescript";

const SOURCE =
  "https://raw.githubusercontent.com/rafaelgobor911/buymyvolvo/main/src/lib/taxonomy/data.ts";
const OURS = path.join(process.cwd(), "src/lib/taxonomy/bmv-data.ts");
const LISTS = ["MODELS", "ENGINES", "TRIMS"] as const;

type Item = { id: string } & Record<string, unknown>;

function literal(node: ts.Expression): unknown {
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  )
    return literal(node.expression);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken)
    return -(literal(node.operand as ts.Expression) as number);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map((e) => literal(e));
  if (ts.isObjectLiteralExpression(node)) {
    const out: Record<string, unknown> = {};
    for (const prop of node.properties) {
      if (!ts.isPropertyAssignment(prop))
        throw new Error(`unsupported property: ${prop.getText()}`);
      const key =
        ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null;
      if (key === null) throw new Error(`unsupported key: ${prop.name.getText()}`);
      out[key] = literal(prop.initializer);
    }
    return out;
  }
  throw new Error(`not a literal: ${node.getText().slice(0, 60)}`);
}

function lists(source: string, file: string): Record<(typeof LISTS)[number], Item[]> {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const found: Partial<Record<(typeof LISTS)[number], Item[]>> = {};
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    for (const decl of stmt.declarationList.declarations) {
      const name = ts.isIdentifier(decl.name) ? decl.name.text : "";
      if ((LISTS as readonly string[]).includes(name) && decl.initializer) {
        found[name as (typeof LISTS)[number]] = literal(decl.initializer) as Item[];
      }
    }
  }
  for (const name of LISTS) if (!found[name]) throw new Error(`${file}: ${name} not found`);
  return found as Record<(typeof LISTS)[number], Item[]>;
}

/** Same JSON whatever the key order. */
const canonical = (v: unknown): string =>
  JSON.stringify(v, (_k, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
      : value,
  );

async function main() {
  const from = process.argv[2];
  const theirs = from
    ? await readFile(from, "utf8")
    : await fetch(SOURCE).then((r) => {
        if (!r.ok) throw new Error(`download failed (HTTP ${r.status}): pass a local path instead`);
        return r.text();
      });
  const a = lists(await readFile(OURS, "utf8"), "bmv-data.ts");
  const b = lists(theirs, from ?? "BMV data.ts");
  const problems: string[] = [];
  for (const name of LISTS) {
    const ours = new Map(a[name].map((i) => [i.id, i]));
    const bmv = new Map(b[name].map((i) => [i.id, i]));
    for (const [id, item] of bmv) {
      if (!ours.has(id)) problems.push(`${name}: "${id}" is new on the BMV`);
      else if (canonical(item) !== canonical(ours.get(id)))
        problems.push(`${name}: "${id}" changed on the BMV`);
    }
    for (const id of ours.keys()) {
      if (!bmv.has(id)) problems.push(`${name}: "${id}" no longer exists on the BMV`);
    }
  }
  const counts = LISTS.map((n) => `${b[n].length} ${n.toLowerCase()}`).join(", ");
  if (problems.length) {
    console.error(
      `Taxonomy differs from the BMV (${counts}):\n${problems.map((p) => `  - ${p}`).join("\n")}`,
    );
    console.error(
      "Copy the changes into src/lib/taxonomy/bmv-data.ts (and a migration for the database).",
    );
    process.exit(1);
  }
  console.log(`Taxonomy matches the BMV (${counts}).`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
