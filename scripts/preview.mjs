#!/usr/bin/env node
/**
 * Builds a single-file static preview of the site for review without a server
 * (published as a private Claude artifact, so Rafa can open it in the app).
 *
 * Renders each route from a running production server (`npm run build` and
 * `npm start`) in a headless browser, so the parts the server streams (lists
 * with pagination, search) are in place, then inlines the CSS and fonts, drops
 * the scripts and turns the routes into hash views (#inicio, #forum…) of one
 * HTML file. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH to use a preinstalled
 * Chromium.
 *
 * Usage: node scripts/preview.mjs <base-url> <output.html>
 */
import { writeFile } from "node:fs/promises";

import { chromium } from "@playwright/test";

const [base = "http://localhost:3000", output = "preview.html"] = process.argv.slice(2);

/** Hash view id → route. The first one is the start view. */
const ROUTES = [
  { id: "inicio", path: "/", label: "Início" },
  { id: "noticias", path: "/noticias", label: "Notícias" },
  {
    id: "noticia",
    path: "/noticias/volvo-cars-treina-robos-humanoides-hexagon-ghent",
    label: "Notícia",
  },
  { id: "materia", path: "/materias/xc60-t8-usado-o-que-observar", label: "Matéria" },
  { id: "guia", path: "/guias/erad-t8-quando-trocar-o-fluido", label: "Guia" },
  { id: "categoria-portal", path: "/categorias/mercado-brasil", label: "Categoria" },
  { id: "busca", path: "/busca?q=erad", label: "Busca" },
  { id: "modelos", path: "/modelos", label: "Modelos" },
  { id: "hub-xc60", path: "/modelos/xc60", label: "Hub XC60" },
  { id: "forum", path: "/forum", label: "Fórum" },
  { id: "categoria", path: "/forum/hibridos-t8", label: "Subfórum" },
  { id: "topico", path: "/forum/t/barulho-no-erad-do-xc60-t8-2019-1042", label: "Tópico" },
  { id: "pecas", path: "/pecas", label: "Peças" },
  { id: "anuncio", path: "/pecas/rodas-19-originais-xc60-2-geracao-2207", label: "Anúncio" },
  { id: "perfil", path: "/u/marina.c", label: "Perfil" },
  { id: "sobre", path: "/sobre", label: "Sobre" },
  { id: "estilo", path: "/estilo", label: "Guia de estilo" },
];

const PHASE = process.env.PREVIEW_PHASE ?? "Fase 2: portal lendo do banco (dados de exemplo)";

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok && res.status !== 404) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}

async function dataUri(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const type = res.headers.get("content-type") ?? "application/octet-stream";
  return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
}

/** Inlines every url(...) of a stylesheet (fonts) as a data URI. */
async function inlineCssUrls(css, cssUrl) {
  const urls = [...new Set([...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]))];
  for (const raw of urls) {
    const clean = raw.replace(/^['"]|['"]$/g, "");
    if (clean.startsWith("data:")) continue;
    css = css.split(`url(${raw})`).join(`url(${await dataUri(new URL(clean, cssUrl))})`);
  }
  return css;
}

const internalHref = new Map(ROUTES.map((r) => [r.path, `#${r.id}`]));

function bodyOf(html, viewId) {
  // The theme class is the preview's job (its own buttons), not the page's;
  // h-full would stretch the preview bar to the whole screen.
  const htmlClass = (html.match(/<html[^>]*class="([^"]*)"/)?.[1] ?? "")
    .split(/\s+/)
    .filter((c) => c && !["light", "dark", "h-full"].includes(c))
    .join(" ");
  const bodyClass = html.match(/<body[^>]*class="([^"]*)"/)?.[1] ?? "";
  let body = html.match(/<body[^>]*>([\s\S]*)<\/body>/)?.[1] ?? "";
  body = body
    .replace(/<script\b[\s\S]*?<\/script>/g, "")
    .replace(/<link\b[^>]*>/g, "")
    .replace(/<template\b[\s\S]*?<\/template>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  // ids repeat across views: suffix them (and the in-page links to them).
  body = body
    .replace(/\sid="([^"]+)"/g, ` id="$1--${viewId}"`)
    .replace(/href="#([^"]+)"/g, `href="#$1--${viewId}"`);
  // Internal links become hash views; other internal paths fall back to the start view.
  body = body.replace(/href="(\/[^"#]*)"/g, (_, path) => {
    const target = internalHref.get(path) ?? `#${ROUTES[0].id}`;
    return `href="${target}"`;
  });
  return { htmlClass, bodyClass, body };
}

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
});
const tab = await browser.newPage({ colorScheme: "light", locale: "pt-BR" });

/** The page as the browser sees it once the streamed parts have arrived. */
async function rendered(url) {
  const res = await tab.goto(url, { waitUntil: "networkidle" });
  if (!res || (!res.ok() && res.status() !== 404)) throw new Error(`${url}: HTTP ${res?.status()}`);
  return `<!doctype html>${await tab.evaluate(() => document.documentElement.outerHTML)}`;
}

const pages = [];
const seenCss = new Set();
let css = "";
for (const route of ROUTES) {
  const html = await rendered(new URL(route.path, base).href);
  // Every route may bring its own stylesheet chunks: inline each one once.
  const links = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map(
    (m) => m[1],
  );
  for (const href of links) {
    if (seenCss.has(href)) continue;
    seenCss.add(href);
    const cssUrl = new URL(href, base);
    css += await inlineCssUrls(await fetchText(cssUrl), cssUrl);
  }
  pages.push({ route, ...bodyOf(html, route.id) });
}

await browser.close();

const views = pages
  .map(
    ({ route, htmlClass, bodyClass, body }, index) =>
      `<section class="mbs-view ${htmlClass} ${bodyClass}" data-view="${route.id}" aria-label="${route.label}"${index === 0 ? "" : " hidden"}>${body}</section>`,
  )
  .join("\n");

const viewList = ROUTES.map(
  (r) => `<a href="#${r.id}" data-view-link="${r.id}">${r.label}</a>`,
).join("");

const page = `<title>Made by Sweden</title>
<style>
${css}
/* Preview shell (not part of the site) */
.mbs-view{font-family:var(--font-sans),ui-sans-serif,system-ui,sans-serif;min-height:100svh}
.mbs-view header.sticky{top:env(safe-area-inset-top,0px)}
body{background:var(--background);color:var(--foreground)}
body::before{content:"";position:fixed;inset:0 0 auto;height:env(safe-area-inset-top,0px);z-index:50;background:var(--background)}
.mbs-preview-bar{display:flex;flex-wrap:wrap;align-items:center;gap:.25rem 1rem;padding-block:.5rem;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));background:#1d3b33;color:#f2f7f5;font:500 .8125rem/1.4 var(--font-sans),ui-sans-serif,system-ui,sans-serif}
.mbs-preview-bar nav{display:flex;gap:.25rem;overflow-x:auto;max-width:100%;scrollbar-width:none}
.mbs-preview-bar .mbs-theme{display:flex;gap:.25rem;margin-left:auto}
.mbs-preview-bar button{font:inherit;color:inherit;background:transparent;border:0;padding:.25rem .5rem;border-radius:9999px;cursor:pointer}
.mbs-preview-bar button[aria-pressed="true"]{background:#fff;color:#111}
.mbs-preview-bar a{color:inherit;padding:.25rem .5rem;border-radius:9999px;text-decoration:none;white-space:nowrap}
.mbs-preview-bar a[aria-current="page"]{background:#fff;color:#111}
.mbs-preview-bar a:focus-visible{outline:2px solid var(--ring);outline-offset:2px}
</style>
<div class="mbs-preview-bar ${pages[0].htmlClass}" role="note"><strong>Prévia</strong><span>${PHASE}</span><div class="mbs-theme" role="group" aria-label="Tema"><button type="button" data-theme-set="light">Claro</button><button type="button" data-theme-set="dark">Escuro</button></div><nav aria-label="Páginas da prévia">${viewList}</nav></div>
${views}
<script>
(() => {
  const views = [...document.querySelectorAll("[data-view]")];
  const names = views.map((v) => v.dataset.view);
  function show() {
    const hash = decodeURIComponent(location.hash.slice(1));
    if (hash && !names.includes(hash) && document.getElementById(hash)) return; // in-page anchor
    const current = names.includes(hash) ? hash : names[0];
    for (const v of views) v.hidden = v.dataset.view !== current;
    for (const a of document.querySelectorAll("[data-view-link]")) {
      if (a.dataset.viewLink === current) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    if (names.includes(hash)) window.scrollTo(0, 0);
  }
  addEventListener("hashchange", show);
  show();

  // Theme: starts from the viewer's theme; the preview bar and the site's own
  // theme button switch it (the site's scripts are not part of the preview).
  const root = document.documentElement;
  let dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  function applyTheme() {
    root.classList.toggle("dark", dark);
    for (const b of document.querySelectorAll("[data-theme-set]")) {
      b.setAttribute("aria-pressed", String((b.dataset.themeSet === "dark") === dark));
    }
  }
  for (const b of document.querySelectorAll("[data-theme-set]")) {
    b.addEventListener("click", () => { dark = b.dataset.themeSet === "dark"; applyTheme(); });
  }
  for (const b of document.querySelectorAll('.mbs-view button[aria-label*="tema"]')) {
    b.addEventListener("click", () => { dark = !dark; applyTheme(); });
  }
  applyTheme();
})();
</script>
`;

await writeFile(output, page);
console.log(`preview: ${output} (${(page.length / 1024).toFixed(0)} KB, ${pages.length} views)`);
