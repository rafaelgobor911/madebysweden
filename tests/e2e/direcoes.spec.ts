import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Phase 1 exploration pages: removed once a direction is chosen.
const PAGES = ["/direcoes", "/direcoes/a", "/direcoes/b"];

test.describe("direções visuais (Fase 1)", () => {
  for (const path of PAGES) {
    test(`${path}: aviso de independência e WCAG 2.1 AA`, async ({ page }) => {
      await page.goto(path);
      await expect(
        page.getByText("sem vínculo com a Volvo Car Corporation ou com a Volvo Car Brasil"),
      ).toBeVisible();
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

  test("as homes de exemplo têm o menu do ecossistema", async ({ page }) => {
    for (const path of ["/direcoes/a", "/direcoes/b"]) {
      await page.goto(path);
      const eco = page.getByRole("navigation", { name: "Ecossistema" });
      await expect(eco.getByRole("link", { name: "Made by Sweden" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expect(eco.getByRole("link", { name: "Buy My Volvo" })).toBeVisible();
    }
  });
});
