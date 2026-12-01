import { expect, test } from "@playwright/test";
import sharp from "sharp";

import { a11y, introduce, member, panel, unique } from "./helpers";

// Parts classifieds end to end (Phase 7): the seed's ads for visitors, and an
// ad from sign-up to sale (photo, contact only for members, edit, report,
// "Meus anúncios", the team's panel).

test("visitante busca peças, vê o anúncio sem o contato e o hub do modelo", async ({ page }) => {
  await page.goto("/pecas");
  await expect(page.getByRole("heading", { name: "Peças e acessórios", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /Rodas 20" originais com pneus/ })).toBeVisible();
  // sold, expired and held ads stay out of the list
  await expect(page.getByRole("link", { name: /Jogo de pastilhas dianteiras/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Grade dianteira do 240/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Kit faróis full LED/ })).toHaveCount(0);
  await a11y(page);

  await page.getByLabel("Modelo").selectOption("s60");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/modelo=s60/);
  await expect(page.getByRole("link", { name: /Rodas 20"/ })).toHaveCount(0);
  await page.getByRole("link", { name: "Lanterna traseira esquerda, S60 2011 a 2013" }).click();

  await expect(
    page.getByRole("heading", { name: "Lanterna traseira esquerda, S60 2011 a 2013" }),
  ).toBeVisible();
  // visible only: the production build keeps the previous page (the list) hidden for "back"
  await expect(page.getByText("R$ 450", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Entre para ver o contato" })).toBeVisible();
  await expect(page.getByRole("link", { name: /WhatsApp/ })).toHaveCount(0);
  await expect(page.getByText(/não intermedeia nem garante negociações/)).toBeVisible();
  await a11y(page);

  // a held ad does not exist for visitors
  await page.goto("/pecas/kit-farois-full-led-para-qualquer-volvo-2308");
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();

  await page.goto("/modelos/240");
  await expect(page.getByRole("heading", { name: "Peças para o 240" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Manual do proprietário original, Volvo 240" }),
  ).toBeVisible();
});

test.describe("classificados (escritas só no desktop)", () => {
  test.skip(({ isMobile }) => isMobile, "As escritas rodam uma vez, no desktop.");

  test("anúncio do cadastro à venda: foto, contato, edição, denúncia e painel", async ({
    browser,
    page,
  }) => {
    test.setTimeout(240_000);
    const id = unique();
    const handle = `vendedor.${id}`;
    const title = `Retrovisor direito completo, XC60 (${id})`;
    const admin = await panel(browser);
    const seller = await member(browser, {
      name: "Vendedor Teste",
      handle,
      email: `${handle}@example.com`,
    });

    // 1. Before the introduction is approved, the form explains why it is closed (D-100).
    await seller.goto("/pecas/anunciar");
    await expect(seller.getByText("Você ainda não pode anunciar")).toBeVisible();
    await introduce(seller, admin, handle);

    // 2. A minimum level set in the panel closes it again, with the reason.
    await admin.goto("/admin/moderacao/bloqueios");
    const settings = admin.getByRole("region", { name: "Classificados de peças" });
    await settings.getByLabel("Quem pode anunciar").selectOption("2");
    await settings.getByRole("button", { name: "Salvar" }).click();
    await expect(admin.getByText("Configuração dos classificados salva.")).toBeVisible();
    await seller.goto("/pecas/anunciar");
    await expect(seller.getByText(/liberado a partir do nível Rodando/)).toBeVisible();
    await settings.getByLabel("Quem pode anunciar").selectOption("0");
    await settings.getByRole("button", { name: "Salvar" }).click();
    await expect(admin.getByText("Configuração dos classificados salva.")).toBeVisible();

    // 3. The ad, with a photo.
    await seller.goto("/pecas/anunciar");
    await seller.getByLabel("Título").fill(title);
    await seller.getByLabel("Categoria").selectOption("carroceria");
    await seller.getByLabel("Estado da peça").selectOption("used");
    await seller.getByLabel("Modelo", { exact: true }).selectOption("xc60");
    await seller.getByLabel("De (ano)", { exact: true }).fill("2014");
    await seller.getByLabel("Até (ano)", { exact: true }).fill("2017");
    await seller.getByLabel("Preço (R$)").fill("1.250");
    await seller.getByLabel("Cidade").fill("Curitiba");
    await seller.getByLabel("UF").selectOption("PR");
    await seller
      .getByLabel("Descrição")
      .fill("Retrovisor completo, com pisca e aquecimento. Sem trincas na capa nem no espelho.");
    const photo = await sharp({
      create: { width: 1200, height: 900, channels: 3, background: "#5d6b4a" },
    })
      .jpeg()
      .toBuffer();
    await seller
      .getByLabel("Enviar fotos")
      .setInputFiles({ name: "retrovisor.jpg", mimeType: "image/jpeg", buffer: photo });
    await expect(seller.getByRole("img", { name: "Foto de capa do anúncio" })).toBeVisible();
    await seller.getByLabel("WhatsApp").fill("(41) 99999-0000");
    await a11y(seller);
    await seller.getByRole("button", { name: "Publicar anúncio" }).click();

    // first visit to an ad page: the dev server compiles it, which can take a while under load
    await expect(seller.getByRole("heading", { name: title, level: 1 })).toBeVisible({
      timeout: 30_000,
    });
    // visible only: the production build keeps the previous page (the list) hidden for "back"
    await expect(
      seller.getByText("R$ 1.250", { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await expect(seller.getByText("XC60 (2014 a 2017)").first()).toBeVisible();
    await expect(seller.getByRole("img", { name: title })).toBeVisible();
    const adUrl = seller.url();
    const path = new URL(adUrl).pathname;
    await a11y(seller);

    // 4. Visitors find it, without the contact; members see the WhatsApp link.
    await page.goto(`/pecas?q=${id}`);
    await page.getByRole("link", { name: title }).click();
    await expect(page.getByRole("link", { name: "Entre para ver o contato" })).toBeVisible();
    await expect(page.getByText("99999-0000")).toHaveCount(0);

    const buyerHandle = `comprador.${id}`;
    const buyer = await member(browser, {
      name: "Comprador Teste",
      handle: buyerHandle,
      email: `${buyerHandle}@example.com`,
    });
    await buyer.goto(path);
    const whatsapp = buyer.getByRole("link", { name: /WhatsApp \(41\) 99999-0000/ });
    await expect(whatsapp).toHaveAttribute("href", /^https:\/\/wa\.me\/5541999990000\?text=/);

    // 5. The buyer reports it.
    await buyer.getByRole("link", { name: "Denunciar" }).click();
    await expect(buyer.getByText(`Anúncio: ${title}`)).toBeVisible();
    await buyer.getByLabel("Outro motivo").check();
    await buyer.getByLabel(/Detalhes/).fill("Teste de denúncia de anúncio.");
    await buyer.getByRole("button", { name: "Enviar denúncia" }).click();
    await expect(buyer.getByText("Denúncia enviada. Obrigado!")).toBeVisible();

    // 6. The seller edits the price, then marks it sold in "Meus anúncios".
    await seller.getByRole("link", { name: "Editar" }).click();
    await expect(seller.getByRole("img", { name: "Foto de capa do anúncio" })).toBeVisible();
    // (the previous form stays hidden in the DOM: role queries skip it)
    await seller.getByRole("textbox", { name: "Preço (R$)" }).fill("1.100");
    await seller.getByRole("button", { name: "Salvar alterações" }).click();
    // visible only: the production build keeps the previous page (the list) hidden for "back"
    await expect(
      seller.getByText("R$ 1.100", { exact: true }).filter({ visible: true }),
    ).toBeVisible();

    await seller.goto("/conta/anuncios");
    const row = seller.getByRole("listitem").filter({ hasText: title });
    await expect(row.getByText("Ativo")).toBeVisible();
    await a11y(seller);
    await row.getByRole("button", { name: "Marcar como vendido" }).click();
    await expect(row.getByText("Vendido")).toBeVisible();
    await page.goto(path);
    await expect(page.getByText("Vendido", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Entre para ver o contato" })).toHaveCount(0);

    // 7. The team removes it from the reports list; the seller is told why.
    await admin.goto("/admin/moderacao");
    const report = admin
      .getByRole("region", { name: /Denúncias abertas/ })
      .getByRole("listitem")
      .filter({ hasText: title });
    await report.getByLabel("Motivo (vai para o autor)").fill("Anúncio de teste");
    await report.getByRole("button", { name: "Remover" }).click();
    await expect(admin.getByText("Anúncio removido. O vendedor foi avisado.")).toBeVisible();
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
    await seller.goto("/conta/notificacoes");
    await expect(seller.getByText(/Anúncio de teste/).first()).toBeVisible();

    // 8. The seller can still delete it (it is their data): gone for good, photos included.
    await seller.goto("/conta/anuncios");
    await expect(row.getByText("Removido pela equipe")).toBeVisible();
    seller.once("dialog", (d) => d.accept());
    await row.getByRole("button", { name: "Excluir" }).click();
    await expect(seller.getByText("Anúncio excluído.")).toBeVisible();
    await expect(seller.getByRole("link", { name: title })).toHaveCount(0);
  });
});
