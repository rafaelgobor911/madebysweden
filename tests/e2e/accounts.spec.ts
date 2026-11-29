import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";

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

  test("edita o perfil, monta a garagem com foto e vê tudo no perfil público", async ({ page }) => {
    const id = unique();
    const who = {
      name: "Bruno Teste",
      handle: `bruno.${id}`,
      email: `bruno.${id}@example.com`,
      password: "senha-boa-123",
    };
    await signUp(page, who);
    await openDemoLink(page);
    await expect(page).toHaveURL(/\/conta$/);

    await page.getByRole("link", { name: /Editar perfil/ }).click();
    await page.getByLabel("Cidade").fill("Curitiba");
    await page.getByLabel("UF").selectOption("PR");
    await page.getByLabel("Sobre você").fill("Dono de um 240 desde 1998.");
    await page.getByRole("button", { name: "Salvar perfil" }).click();
    await expect(page.getByText("Perfil salvo.")).toBeVisible();

    await page.goto("/conta/garagem");
    await a11y(page);
    const add = page.getByRole("region", { name: "Adicionar um carro" });
    await add.getByLabel("Modelo").selectOption("xc60");
    await add.getByLabel("Ano").fill("2019");
    await add.getByLabel("Versão ou motor").fill("T8 Inscription");
    await add.getByLabel("Cor").fill("Cinza");
    await add.getByLabel("Quilometragem").fill("92.000");
    await add.getByRole("button", { name: "Adicionar à garagem" }).click();
    await expect(page.getByText("Carro adicionado à garagem.")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Volvo XC60 T8 Inscription 2019" }),
    ).toBeVisible();
    await expect(page.getByText("Tenho · principal")).toBeVisible();

    const photo = await sharp({
      create: { width: 1200, height: 900, channels: 3, background: { r: 40, g: 80, b: 70 } },
    })
      .jpeg()
      .toBuffer();
    await page
      .getByLabel("Enviar fotos do XC60")
      .setInputFiles({ name: "xc60.jpg", mimeType: "image/jpeg", buffer: photo });
    await expect(
      page.getByRole("img", { name: "Volvo XC60 T8 Inscription 2019, foto 1" }),
    ).toBeVisible();

    await page.goto(`/u/${who.handle}`);
    await expect(page.getByRole("heading", { name: "Bruno Teste", level: 1 })).toBeVisible();
    await expect(page.getByText(/Curitiba\/PR · membro desde/)).toBeVisible();
    await expect(page.getByText("Dono de um 240 desde 1998.")).toBeVisible();
    await expect(page.getByRole("img", { name: "Volvo XC60 T8 Inscription 2019" })).toBeVisible();
    await expect(page.getByText("92.000 km", { exact: false })).toBeVisible();
    await a11y(page);

    await page.goto("/conta/garagem");
    await page.getByRole("button", { name: /Remover da garagem/ }).click();
    await expect(page.getByText("Carro removido da garagem.")).toBeVisible();
    await expect(page.getByText("Sua garagem está vazia.", { exact: false })).toBeVisible();
  });

  test("preferências, baixar os dados e excluir a conta", async ({ page }) => {
    const id = unique();
    const who = {
      name: "Carla Teste",
      handle: `carla.${id}`,
      email: `carla.${id}@example.com`,
      password: "senha-boa-123",
    };
    await signUp(page, who);
    await openDemoLink(page);

    await page.goto("/conta/preferencias");
    await a11y(page);
    await page.getByRole("checkbox", { name: /Novidades do Made by Sweden/ }).check();
    await page.getByRole("button", { name: "Salvar preferências" }).click();
    await expect(page.getByText("Preferências salvas.")).toBeVisible();

    const exported = await page.request.get("/conta/dados/exportar");
    expect(exported.headers()["content-disposition"]).toMatch(
      /attachment; filename="madebysweden-meus-dados-/,
    );
    const data = await exported.json();
    expect(data.conta).toMatchObject({
      apelido: who.handle,
      nome: "Carla Teste",
      email_de_login: who.email,
    });
    expect(data.preferencias_de_email.novidades).toBe(true);
    expect(data.aceites.map((a: { documento: string }) => a.documento).sort()).toEqual([
      "privacidade",
      "regras-do-forum",
      "termos",
    ]);

    await page.goto("/conta/dados");
    await a11y(page);
    await page.getByLabel(/Para confirmar, digite o seu apelido/).fill("outro");
    await page.getByRole("button", { name: "Excluir minha conta" }).click();
    await expect(page.getByText(/digite o seu apelido exatamente/)).toBeVisible();
    await page.getByLabel(/Para confirmar, digite o seu apelido/).fill(who.handle);
    await page.getByRole("button", { name: "Excluir minha conta" }).click();
    await expect(page.getByRole("heading", { name: "Conta excluída" })).toBeVisible();

    const gone = await page.goto(`/u/${who.handle}`);
    await expect(page.getByRole("heading", { name: "Carla Teste" })).toHaveCount(0);
    expect(gone?.status()).toBeLessThan(500);

    // The login is shared with Buy My Volvo and stays: signing in again starts a new profile.
    await page.goto("/entrar");
    await page.getByLabel("E-mail").first().fill(who.email);
    await page.getByLabel("Senha", { exact: true }).fill(who.password);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/conta\/bem-vindo/);
    await expect(
      page.getByRole("heading", { name: "Boas-vindas ao Made by Sweden" }),
    ).toBeVisible();
  });
});
