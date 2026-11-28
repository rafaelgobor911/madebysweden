import { expect, test } from "@playwright/test";

test.describe("layout base", () => {
  test("home tem cabeçalho, menu do ecossistema e aviso de independência", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Made by Sweden/);
    await expect(page.getByRole("link", { name: /página inicial/ }).first()).toBeVisible();

    const ecosystem = page.getByRole("navigation", { name: "Ecossistema" });
    await expect(ecosystem.getByRole("link", { name: "Fórum" })).toHaveAttribute("href", "/forum");
    await expect(ecosystem.getByRole("link", { name: "Buy My Volvo" })).toHaveAttribute(
      "href",
      /buymyvolvo\.com\.br/,
    );

    await expect(page.getByTestId("independence-notice")).toContainText(
      "sem vínculo com a Volvo Car Corporation ou com a Volvo Car Brasil",
    );
  });

  test("fica fora dos buscadores antes do lançamento", async ({ page, request }) => {
    await page.goto("/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /");
  });

  test("página inexistente responde 404 com o layout", async ({ page }) => {
    const response = await page.goto("/nao-existe");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
    await expect(page.getByTestId("independence-notice")).toBeVisible();
  });

  test("sem rolagem horizontal no celular", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("o botão de tema alterna entre claro e escuro", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).not.toHaveClass(/dark/);
    await page.getByRole("button", { name: "Ativar tema escuro" }).click();
    await expect(html).toHaveClass(/dark/);
    await page.getByRole("button", { name: "Ativar tema claro" }).click();
    await expect(html).not.toHaveClass(/dark/);
  });
});
