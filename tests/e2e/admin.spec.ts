import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";

import { member, unique } from "./helpers";

const a11y = async (page: Page) => {
  // The panel streams its metadata: wait for the <title> before checking.
  await expect(page).toHaveTitle(/\S/);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
};

async function signIn(page: Page) {
  await page.goto("/admin/entrar");
  await page.getByRole("button", { name: "Entrar com o login de teste" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test("visitante sem login vai para a tela de entrar", async ({ page }) => {
  await page.goto("/admin/posts");
  await expect(page).toHaveURL(/\/admin\/entrar$/);
  await expect(page.getByRole("heading", { name: "Entrar no painel" })).toBeVisible();
  await a11y(page);
});

test.describe("painel (escritas só no desktop)", () => {
  test.skip(({ isMobile }) => isMobile, "As escritas rodam uma vez, no desktop.");
  test.describe.configure({ mode: "serial" });

  test("escreve, ilustra e publica uma matéria, que aparece no site", async ({ page }) => {
    await signIn(page);
    await a11y(page);
    await page.goto("/admin/posts");
    await page.getByRole("button", { name: "Nova matéria" }).click();
    await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f-]{36}$/);

    await page
      .getByRole("textbox", { name: "Título", exact: true })
      .fill("V60 Cross Country: um teste de ponta a ponta");
    await page.getByLabel("Linha fina").fill("Escrita no painel, publicada no site.");
    const editor = page.getByRole("textbox", { name: "Texto" });
    await editor.click();
    await page.keyboard.type("Primeiro parágrafo escrito no editor.");
    await page.getByRole("button", { name: "Título", exact: true }).click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");

    // Featured image: upload through the picker.
    const jpeg = await sharp({
      create: { width: 1800, height: 1200, channels: 3, background: { r: 30, g: 80, b: 70 } },
    })
      .jpeg()
      .toBuffer();
    await page.getByRole("button", { name: "Escolher imagem destacada" }).click();
    const dialog = page.getByRole("dialog", { name: "Escolher imagem" });
    await dialog.getByText("Enviar novas imagens").click();
    await dialog
      .getByLabel("Imagens")
      .setInputFiles({ name: "teste.jpg", mimeType: "image/jpeg", buffer: jpeg });
    await dialog.getByLabel("Texto alternativo").fill("Volvo verde numa estrada de teste");
    await dialog.getByLabel("Crédito").fill("Foto: teste automatizado");
    await dialog.getByRole("button", { name: "Enviar" }).click();
    await expect(
      dialog.getByRole("button", { name: "Volvo verde numa estrada de teste", pressed: true }),
    ).toBeVisible({ timeout: 30_000 });
    await dialog.getByRole("button", { name: "Usar esta imagem" }).click();
    await expect(
      page.getByRole("img", { name: "Volvo verde numa estrada de teste" }),
    ).toBeVisible();

    await page.getByLabel("Categoria").selectOption({ label: "Mercado Brasil" });
    await page.getByRole("button", { name: "Publicar agora" }).click();
    await expect(page.getByText(/Publicado\. Já está no site\./)).toBeVisible();

    await page.goto("/materias/v60-cross-country-um-teste-de-ponta-a-ponta");
    await expect(
      page.getByRole("heading", { level: 1, name: "V60 Cross Country: um teste de ponta a ponta" }),
    ).toBeVisible();
    await expect(page.getByText("Primeiro parágrafo escrito no editor.")).toBeVisible();
    await expect(
      page.getByRole("img", { name: "Volvo verde numa estrada de teste" }),
    ).toBeVisible();
    await expect(page.getByText("Foto: teste automatizado")).toBeVisible();
    await page.goto("/materias");
    await expect(
      page.getByRole("link", { name: "V60 Cross Country: um teste de ponta a ponta" }).first(),
    ).toBeVisible();
  });

  test("agenda uma notícia, que só aparece na hora marcada", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/posts");
    await page.getByRole("button", { name: "Nova notícia" }).click();
    await page
      .getByRole("textbox", { name: "Título", exact: true })
      .fill("Notícia agendada para o futuro");
    await page.getByLabel("Agendar para (horário de Brasília)").fill("2099-01-01T09:00");
    await page.getByRole("button", { name: "Agendar" }).click();
    await expect(page.getByText(/Publicação agendada\./)).toBeVisible();
    await expect(page.getByText("Situação: Agendado", { exact: true })).toBeVisible();

    const res = await page.goto("/noticias/noticia-agendada-para-o-futuro");
    await expect(page.getByRole("heading", { name: "Notícia agendada para o futuro" })).toHaveCount(
      0,
    );
    expect(res?.status()).toBeLessThan(500);
  });

  test("cadastra uma geração, que aparece no hub do modelo", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/modelos/c40");
    const form = page.getByRole("form", { name: "Nova geração" });
    await form.getByLabel("Nome", { exact: true }).fill("Geração de teste");
    await form.getByLabel("De", { exact: true }).fill("2026");
    await form.getByLabel("Plataforma").fill("Plataforma X");
    await form.getByRole("button", { name: "Adicionar geração" }).click();
    await expect(page.getByText("Geração salva.")).toBeVisible();
    await expect(page.getByRole("form", { name: "Geração Geração de teste" })).toBeVisible();

    await page.goto("/modelos/c40");
    await expect(page.getByText("Geração de teste")).toBeVisible();

    await page.goto("/admin/modelos/c40");
    await page.getByRole("button", { name: "Excluir Geração de teste" }).click();
    await expect(page.getByText("Geração excluída.")).toBeVisible();
    await expect(page.getByRole("form", { name: "Geração Geração de teste" })).toHaveCount(0);
  });

  test("áreas do fórum: cria, edita e exclui uma área vazia", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/forum");
    const form = page.getByRole("form", { name: "Nova área" });
    await form.getByLabel("Nome").fill("Área de teste do painel");
    await form.getByLabel("Seção").selectOption({ label: "Sobre o site" });
    await form.getByRole("button", { name: "Criar área" }).click();
    await expect(page.getByText("Área salva.")).toBeVisible();
    await page.getByText("Área de teste do painel").click();
    await page.getByRole("button", { name: "Excluir área vazia" }).click();
    await expect(page.getByText("Área excluída.")).toBeVisible();
    await page.goto("/forum/area-de-teste-do-painel");
    await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  });

  test("papel de uma pessoa trocado na própria linha da tabela", async ({ browser, page }) => {
    const id = unique();
    const handle = `papel.${id}`;
    const person = await member(browser, {
      name: "Papel Teste",
      handle,
      email: `${handle}@example.com`,
    });
    await signIn(page);
    await page.goto(`/admin/usuarios?q=${encodeURIComponent(handle)}`);
    const row = page.getByRole("row").filter({ hasText: `@${handle}` });
    await expect(row.getByLabel("Papel de Papel Teste", { exact: true })).toHaveValue("user");
    await row.getByLabel("Papel de Papel Teste", { exact: true }).selectOption("moderator");
    await row.getByRole("button", { name: "Salvar o papel de Papel Teste" }).click();
    await expect(page.getByText("Papel atualizado.")).toBeVisible();

    // saved: the row shows the new role after a reload (what each role opens: access.test.ts)
    await page.reload();
    await expect(row.getByLabel("Papel de Papel Teste", { exact: true })).toHaveValue("moderator");
    await person.close();
  });

  test("telas do painel sem violações de acessibilidade", async ({ page }) => {
    await signIn(page);
    for (const path of [
      "/admin/posts",
      "/admin/midia",
      "/admin/categorias",
      "/admin/modelos",
      "/admin/modelos/xc60",
      "/admin/forum",
      "/admin/moderacao",
      "/admin/moderacao/membros",
      "/admin/moderacao/membros/apressado.t5",
      "/admin/moderacao/bloqueios",
      "/admin/usuarios",
      "/admin/configuracoes",
    ]) {
      await page.goto(path);
      await a11y(page);
    }
  });
});

test("painel no celular: sem rolagem horizontal e com saída visível", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Verificação de layout do celular.");
  await signIn(page);
  for (const path of [
    "/admin",
    "/admin/posts",
    "/admin/midia",
    "/admin/categorias",
    "/admin/forum",
    "/admin/moderacao",
    "/admin/moderacao/bloqueios",
    "/admin/usuarios",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  await expect(page.getByRole("button", { name: "Sair" })).toBeVisible();
  await a11y(page);
});
