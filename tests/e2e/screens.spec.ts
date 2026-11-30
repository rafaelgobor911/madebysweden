import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Public screens (seed data), plus the style guide.
const SCREENS = [
  "/",
  "/noticias",
  "/noticias/volvo-cars-treina-robos-humanoides-hexagon-ghent",
  "/materias/xc60-t8-usado-o-que-observar",
  "/guias/erad-t8-quando-trocar-o-fluido",
  "/modelos",
  "/modelos/xc60",
  "/forum",
  "/forum/hibridos-t8",
  "/forum/t/barulho-no-erad-do-xc60-t8-2019-1042",
  "/forum/busca?q=ERAD",
  "/pecas",
  "/pecas/rodas-20-originais-com-pneus-xc90-2-geracao-2300",
  "/pecas?modelo=xc90&uf=SP",
  "/modelos/240",
  "/u/marina.c",
  "/termos",
  "/privacidade",
  "/regras-do-forum",
  "/cookies",
  "/estilo",
];

for (const scheme of ["light", "dark"] as const) {
  test.describe(`telas no tema ${scheme === "light" ? "claro" : "escuro"}`, () => {
    test.use({ colorScheme: scheme });

    for (const path of SCREENS) {
      test(`${path}: aviso, WCAG 2.1 AA e sem rolagem lateral`, async ({ page }) => {
        const response = await page.goto(path);
        expect(response?.status()).toBe(200);
        await expect(page.getByTestId("independence-notice")).toBeVisible();
        if (scheme === "dark") await expect(page.locator("html")).toHaveClass(/dark/);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(results.violations).toEqual([]);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  });
}

test("sem acesso ao Buy My Volvo, home e hub mostram o link para os carros", async ({ page }) => {
  // e2e runs without BMV_SUPABASE_URL: the adapter is off and only the links show (D-102).
  await page.goto("/");
  const home = page.getByRole("region", { name: "À venda no Buy My Volvo" });
  await expect(home.getByRole("link", { name: "Ver carros no Buy My Volvo" })).toHaveAttribute(
    "href",
    /buymyvolvo\.com\.br|localhost/,
  );
  await page.goto("/modelos/xc60");
  const hub = page.getByRole("region", { name: "XC60 à venda no Buy My Volvo" });
  await expect(hub.getByRole("link", { name: "Ver XC60 à venda no Buy My Volvo" })).toHaveAttribute(
    "href",
    /\/volvo\/xc60$/,
  );
  await expect(hub.getByRole("link", { name: "Anunciar meu Volvo" })).toBeVisible();
});

test("matéria de press release traz crédito da foto e link da fonte", async ({ page }) => {
  await page.goto("/noticias/volvo-cars-treina-robos-humanoides-hexagon-ghent");
  await expect(page.getByText("Foto: Volvo Cars / divulgação.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Press release original/ })).toHaveAttribute(
    "href",
    /news\.cision\.com/,
  );
});

test("tópico resolvido destaca a solução", async ({ page }) => {
  await page.goto("/forum/t/barulho-no-erad-do-xc60-t8-2019-1042");
  await expect(page.getByText("Solução aceita")).toBeVisible();
  await page.getByRole("link", { name: /Ir para a resposta de tecnico.ricardo/ }).click();
  await expect(page).toHaveURL(/#post-[0-9a-f-]{36}$/);
});

test("espaços de anúncio ficam desligados fora do guia de estilo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("complementary", { name: "Publicidade" })).toHaveCount(0);
  await page.goto("/estilo");
  await expect(page.getByRole("complementary", { name: "Publicidade" })).toHaveCount(2);
});
