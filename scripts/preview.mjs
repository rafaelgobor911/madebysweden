#!/usr/bin/env node
/**
 * Builds a single-file static preview of the site for review without a server
 * (published as a private Claude artifact, so Rafa can open it in the app).
 *
 * Reads each route from a running production server (`npm run build` and
 * `npm start`), inlines the CSS and fonts, drops the scripts and turns the
 * routes into hash views (#inicio, #forum…) of one HTML file.
 *
 * Usage: node scripts/preview.mjs <base-url> <output.html>
 */
import { writeFile } from "node:fs/promises";

const [base = "http://localhost:3000", output = "preview.html"] = process.argv.slice(2);

/** Hash view id → route. The first one is the start view. */
const ROUTES = [
  { id: "direcoes", path: "/direcoes", label: "Direções" },
  { id: "direcao-a", path: "/direcoes/a", label: "Home A" },
  { id: "direcao-b", path: "/direcoes/b", label: "Home B" },
];

const PHASE = process.env.PREVIEW_PHASE ?? "Fase 1: direções visuais";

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
  const htmlClass = html.match(/<html[^>]*class="([^"]*)"/)?.[1] ?? "";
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

const pages = [];
const seenCss = new Set();
let css = "";
for (const route of ROUTES) {
  const html = await fetchText(new URL(route.path, base));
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
.mbs-preview-bar{display:flex;flex-wrap:wrap;align-items:center;gap:.25rem 1rem;padding-block:.5rem;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));background:var(--accent);color:var(--accent-foreground);font:500 .8125rem/1.4 var(--font-sans),ui-sans-serif,system-ui,sans-serif}
.mbs-preview-bar nav{display:flex;flex-wrap:wrap;gap:.25rem}
.mbs-preview-bar a{color:inherit;padding:.25rem .5rem;border-radius:9999px;text-decoration:none}
.mbs-preview-bar a[aria-current="page"]{background:var(--card)}
.mbs-preview-bar a:focus-visible{outline:2px solid var(--ring);outline-offset:2px}
</style>
<div class="mbs-preview-bar ${pages[0].htmlClass}" role="note"><strong>Prévia</strong><span>${PHASE}</span><nav aria-label="Páginas da prévia">${viewList}</nav></div>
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
})();
</script>
`;

await writeFile(output, page);
console.log(`preview: ${output} (${(page.length / 1024).toFixed(0)} KB, ${pages.length} views)`);
