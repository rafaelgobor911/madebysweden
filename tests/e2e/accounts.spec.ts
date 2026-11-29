import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

// Accounts run on the local stand-in for Supabase Auth (D-73): demo mode without
// e-mail shows the link of each account e-mail on screen.

const a11y = async (page: Page) => {
  await expect(page).toHaveTitle(/\S/);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
};

const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function signUp(
  page: Page,
  who: { name: string; handle: string; email: string; password: string },
) {
  await page.goto("/cadastro");
  await page.getByLabel("Nome", { exact: true }).fill(who.name);
  await page.getByLabel("Apelido").fill(who.handle);
  await page.getByLabel("E-mail").fill(who.email);
  await page.getByLabel("Senha", { exact: true }).fill(who.password);
  await page.getByRole("checkbox", { name: /Li e aceito/ }).check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText(/Conta criada\. Enviamos um link de confirmação/)).toBeVisible();
}

async function openDemoLink(page: Page) {
  const href = await page
    .getByRole("link", { name: "abrir o link do e-mail" })
    .getAttribute("href");
  // The e-mail carries the site's address; the tests run on another port.
  const url = new URL(href!);
  await page.goto(url.pathname + url.search);
}

test("telas de conta sem violações de acessibilidade", async ({ page }) => {
  for (const path of ["/entrar", "/cadastro", "/senha"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await a11y(page);
  }
});

test.describe("contas (escritas só no desktop)", () => {
  test.skip(({ isMobile }) => isMobile, "As escritas rodam uma vez, no desktop.");

  test("cadastro, confirmação, sair, entrar e trocar a senha esquecida", async ({ page }) => {
    const id = unique();
    const who = {
      name: "Marina Teste",
      handle: `marina.${id}`,
      email: `marina.${id}@example.com`,
      password: "senha-boa-123",
    };
    await signUp(page, who);

    // Before confirming, the password does not get in.
    await page.goto("/entrar");
    await page.getByLabel("E-mail").first().fill(who.email);
    await page.getByLabel("Senha", { exact: true }).fill(who.password);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.getByText(/Confirme o seu e-mail antes de entrar/)).toBeVisible();

    // The confirmation link signs in and opens the account.
    await page.goto("/cadastro");
    await signUp(page, { ...who, handle: `outra.${id}`, email: `outra.${id}@example.com` });
    await openDemoLink(page);
    await expect(page).toHaveURL(/\/conta$/);
    await expect(page.getByRole("heading", { name: "Minha conta" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Marina\s*,\s*minha conta$/ })).toBeVisible();
    await a11y(page);

    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/$/);

    // Forgotten password: link, new password, sign in with it.
    await page.goto("/senha");
    await page.getByLabel("E-mail").fill(`outra.${id}@example.com`);
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect(page.getByText(/Se existir uma conta com/)).toBeVisible();
    await openDemoLink(page);
    await expect(page.getByRole("heading", { name: "Nova senha" })).toBeVisible();
    await page.getByLabel("Nova senha", { exact: true }).fill("outra-senha-456");
    await page.getByLabel("Repita a nova senha").fill("outra-senha-456");
    await page.getByRole("button", { name: "Salvar nova senha" }).click();
    await expect(page.getByText("Senha trocada.")).toBeVisible();
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/entrar");
    await page.getByLabel("E-mail").first().fill(`outra.${id}@example.com`);
    await page.getByLabel("Senha", { exact: true }).fill("outra-senha-456");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/conta$/);
  });

  test("avisos de cadastro: apelido em uso, e-mail que já tem conta, senha curta", async ({
    page,
  }) => {
    const id = unique();
    const who = {
      name: "Pedro Teste",
      handle: `pedro.${id}`,
      email: `pedro.${id}@example.com`,
      password: "senha-boa-123",
    };
    await signUp(page, who);

    await page.goto("/cadastro");
    await page.getByLabel("Nome", { exact: true }).fill("Outro Pedro");
    await page.getByLabel("Apelido").fill(who.handle);
    await page.getByLabel("E-mail").fill(`novo.${id}@example.com`);
    await page.getByLabel("Senha", { exact: true }).fill("curta");
    await page.getByRole("checkbox", { name: /Li e aceito/ }).check();
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect(page.getByText(/pelo menos 8 caracteres/)).toBeVisible();

    await page.getByLabel("Senha", { exact: true }).fill("senha-boa-123");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect(page.getByText("Esse apelido já está em uso. Escolha outro.")).toBeVisible();

    await page.getByLabel("Apelido").fill(`novo.${id}`);
    await page.getByLabel("E-mail").fill(who.email);
    await page.getByLabel("Senha", { exact: true }).fill("senha-boa-123");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect(page.getByText(/Já existe uma conta com esse e-mail/)).toBeVisible();
  });

  test("entra sem senha, pelo link de acesso", async ({ page }) => {
    const id = unique();
    const who = {
      name: "Ana Teste",
      handle: `ana.${id}`,
      email: `ana.${id}@example.com`,
      password: "senha-boa-123",
    };
    await signUp(page, who);
    await page.goto("/entrar");
    await page.getByRole("textbox", { name: "E-mail" }).last().fill(who.email);
    await page.getByRole("button", { name: "Receber link de acesso" }).click();
    await expect(page.getByText(/Se existir uma conta com/)).toBeVisible();
    const href = await page
      .getByRole("link", { name: "abrir o link do e-mail" })
      .getAttribute("href");
    const link = new URL(href!);
    await page.goto(link.pathname + link.search);
    await expect(page).toHaveURL(/\/conta$/);
    await expect(page.getByText(`Conectado como ${who.email}.`)).toBeVisible();

    // A used link does not work twice.
    await page.context().clearCookies();
    await page.goto(link.pathname + link.search);
    await expect(page).toHaveURL(/\/entrar\?erro=link/);
    await expect(page.getByText(/Esse link expirou ou já foi usado/)).toBeVisible();
  });
});
