import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { panel } from "./helpers";

// Operation (Phase 9): the health check the availability monitor reads, the
// panel's error log and the footer links of the launch.

test("o monitor de disponibilidade lê o /api/health", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(await response.json()).toEqual({ ok: true, database: true, maintenance: false });
});

test("rodapé leva aos cookies (e ao guia de estilo só no ambiente de testes)", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("navigation", { name: "Rodapé" });
  await expect(footer.getByRole("link", { name: "Cookies" })).toHaveAttribute("href", "/cookies");
  // e2e runs in demo mode, like staging
  await expect(footer.getByRole("link", { name: "Guia de estilo" })).toBeVisible();
});

test.describe("painel (só no desktop)", () => {
  test.skip(({ isMobile }) => isMobile, "O painel roda uma vez, no desktop.");

  test("erros do servidor no painel", async ({ browser }) => {
    const admin = await panel(browser);
    await admin.getByRole("link", { name: "Erros", exact: true }).click();
    await expect(admin.getByRole("heading", { name: "Erros do servidor" })).toBeVisible();
    // empty after the seed; the dev server may have logged something during the run
    await expect(
      admin
        .getByText("Nenhum erro registrado")
        .or(admin.getByRole("button", { name: "Limpar todos" })),
    ).toBeVisible();
    const results = await new AxeBuilder({ page: admin })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
});
