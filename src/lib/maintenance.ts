/**
 * Maintenance mode (Phase 9): with MAINTENANCE_MODE=true the public site answers
 * 503 with a short page, from the proxy, without touching the database (it works
 * even while the database is down or being restored). The team's panel and the
 * health check keep working. Vercel applies a variable change on the next deploy.
 */
import { site } from "@/lib/site";

export const maintenanceMode = () =>
  ["true", "1"].includes(process.env.MAINTENANCE_MODE?.trim().toLowerCase() ?? "");

/** Paths that stay open during maintenance. */
export const openDuringMaintenance = (path: string) =>
  path.startsWith("/admin") ||
  path === "/api/health" ||
  path === "/icon" ||
  path === "/apple-icon" ||
  path === "/robots.txt";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Self-contained page (inline styles, no app CSS or JS), Granito colors, light and dark. */
export function maintenancePage(): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Em manutenção | ${esc(site.name)}</title>
<link rel="icon" href="/icon">
<style>
:root{color-scheme:light dark;--paper:#fff;--ink:#15171a;--muted:#5b6168;--pine:#1f5a46}
@media (prefers-color-scheme:dark){:root{--paper:#121417;--ink:#eef0f2;--muted:#a3a9b0;--pine:#7cc4a4}}
*{box-sizing:border-box}body{margin:0;min-height:100svh;display:flex;flex-direction:column;background:var(--paper);color:var(--ink);font-family:"Albert Sans",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
main{flex:1;width:100%;max-width:44rem;margin:0 auto;padding:4rem 1rem}
.mark{font-size:.9rem;color:var(--muted);margin:0}.word{font-size:1.6rem;font-weight:800;letter-spacing:-.03em;margin:0 0 3rem}
h1{font-size:clamp(2rem,1.4rem+3vw,3rem);line-height:1.05;letter-spacing:-.035em;font-weight:800;margin:0 0 1rem}
p{font-size:1.0625rem;line-height:1.6;margin:0 0 1rem}a{color:var(--pine);font-weight:700}
footer{border-top:2px solid var(--ink);padding:1.5rem 1rem;font-size:.875rem;color:var(--muted)}footer p{max-width:44rem;margin:0 auto;font-size:.875rem}
</style>
</head>
<body>
<main>
<p class="mark">Made by</p><p class="word">Sweden</p>
<h1>Voltamos já</h1>
<p>O site está em manutenção por alguns minutos. Nada do que você publicou se perdeu.</p>
<p>Enquanto isso, a comunidade está no Instagram: <a href="${esc(site.instagram.url)}">@${esc(site.instagram.handle)}</a>.</p>
</main>
<footer><p>${esc(site.independenceNotice)}</p></footer>
</body>
</html>`;
}
