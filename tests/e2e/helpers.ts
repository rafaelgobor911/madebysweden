import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page } from "@playwright/test";

// Shared steps of the end-to-end tests that write (forum, parts): sign up on the
// local stand-in for Supabase Auth, the team's panel and the D-100 introduction.

export const a11y = async (page: Page) => {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
};

export const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Signs up, follows the confirmation link (shown on screen in demo mode) and lands in /conta. */
export async function member(
  browser: Browser,
  who: { name: string; handle: string; email: string },
) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/cadastro");
  await page.getByLabel("Nome", { exact: true }).fill(who.name);
  await page.getByLabel("Apelido").fill(who.handle);
  await page.getByLabel("E-mail").fill(who.email);
  await page.getByLabel("Senha", { exact: true }).fill("senha-boa-123");
  await page.getByRole("checkbox", { name: /Li e aceito/ }).check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  const href = await page
    .getByRole("link", { name: "abrir o link do e-mail" })
    .getAttribute("href");
  const url = new URL(href!);
  await page.goto(url.pathname + url.search);
  await expect(page).toHaveURL(/\/conta$/);
  return page;
}

/** The team's panel, with the test login (an administrator). */
export async function panel(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin/entrar");
  await page.getByRole("button", { name: "Entrar com o login de teste" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  return page;
}

/** Approves, in the moderation queue, the pending post that contains `text`. */
export async function approve(admin: Page, text: string) {
  await admin.goto("/admin/moderacao");
  const item = admin.getByRole("listitem").filter({ hasText: text }).first();
  await item.getByRole("button", { name: "Aprovar" }).click();
  await expect(admin.getByText("Post aprovado.")).toBeVisible();
}

/** A new member's first post is their introduction, approved by the team (D-100). */
export async function introduce(page: Page, admin: Page, handle: string) {
  await page.goto("/forum/novo?categoria=hibridos-t8");
  await expect(page.getByText(/comece pela sua apresentação/)).toBeVisible();
  const title = `Olá, sou ${handle}`;
  await page.getByLabel("Título").fill(title);
  await type(page, "Texto", "Cheguei agora: tenho um Volvo e quero aprender com vocês.");
  await page.getByRole("button", { name: "Publicar tópico" }).click();
  await expect(page.getByText("Aguardando aprovação da equipe").first()).toBeVisible();
  await approve(admin, title);
}

export async function type(page: Page, editorName: string, text: string) {
  const editor = page.getByRole("textbox", { name: editorName });
  await editor.click();
  await page.keyboard.type(text);
}
