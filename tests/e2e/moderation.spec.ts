import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, test } from "@playwright/test";

// Phase 6: the moderation scenario of the seed handled in the panel (the phase's
// delivery), reports from members, sanctions and the sign-up anti-spam.

const a11y = async (page: Page) => {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
};

const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function panel(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin/entrar");
  await page.getByRole("button", { name: "Entrar com o login de teste" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  return page;
}

async function signUp(page: Page, handle: string, email: string) {
  await page.goto("/cadastro");
  await page.getByLabel("Nome", { exact: true }).fill("Teste Moderação");
  await page.getByLabel("Apelido").fill(handle);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill("senha-boa-123");
  await page.getByRole("checkbox", { name: /Li e aceito/ }).check();
  await page.getByRole("button", { name: "Criar conta" }).click();
}

async function member(browser: Browser, handle: string) {
  const page = await (await browser.newContext()).newPage();
  await signUp(page, handle, `${handle}@example.com`);
  const href = await page
    .getByRole("link", { name: "abrir o link do e-mail" })
    .getAttribute("href");
  const url = new URL(href!);
  await page.goto(url.pathname + url.search);
  await expect(page).toHaveURL(/\/conta$/);
  return page;
}

test("textos legais e regras do fórum no ar, com a versão", async ({ page }) => {
  await page.goto("/regras-do-forum");
  await expect(page.getByRole("heading", { level: 1, name: "Regras do fórum" })).toBeVisible();
  await expect(page.getByText(/Versão de \d{2}\/\d{2}\/\d{4}/)).toBeVisible();
  await expect(page.getByText("Rascunho para revisão")).toBeVisible();
  await page.goto("/cadastro");
  await expect(
    page.locator("main form").getByRole("link", { name: "Regras do fórum" }),
  ).toHaveAttribute("href", "/regras-do-forum");
});

test.describe("moderação (escritas só no desktop)", () => {
  test.skip(({ isMobile }) => isMobile, "As escritas rodam uma vez, no desktop.");

  test("a simulação do seed tratada pelo painel", async ({ browser, page }) => {
    const admin = await panel(browser);
    await admin.goto("/admin");
    await expect(admin.getByRole("link", { name: /posts aguardando/ })).toBeVisible();
    await admin.goto("/admin/moderacao");
    await a11y(admin);

    const queue = admin.getByRole("region", { name: /Aguardando aprovação/ });
    const reports = admin.getByRole("region", { name: /Denúncias abertas/ });
    await expect(queue.getByText("Renda extra para donos de Volvo")).toBeVisible();
    // the reply selling parts in a technical topic, held by 3 reports (the seed's held ad is another item)
    await expect(
      reports
        .getByRole("listitem")
        .filter({ hasText: "pecas.baratas" })
        .getByText(/fora do ar até a decisão/),
    ).toBeVisible();
    await expect(
      reports
        .getByRole("listitem")
        .filter({ hasText: "Kit faróis full LED" })
        .getByText(/fora do ar até a decisão/),
    ).toBeVisible();

    // 1. The newcomer's introduction is fine: approve it, and it shows in the area.
    const carla = queue.getByRole("listitem").filter({ hasText: "carla.v40" });
    await carla.getByRole("button", { name: "Aprovar" }).click();
    await expect(admin.getByText("Post aprovado.")).toBeVisible();
    await page.goto("/forum/apresentacoes");
    await expect(page.getByRole("link", { name: "Oi! Sou a Carla, do V40 T4" })).toBeVisible();

    // 2. The rude reply: hide it with a reason.
    const rude = reports.getByRole("listitem").filter({ hasText: "apressado.t5" });
    await rude.getByLabel("Motivo (vai para o autor)").fill("Desrespeito com quem pergunta");
    await rude.getByRole("button", { name: "Ocultar" }).click();
    await expect(admin.getByText("Post ocultado. O autor foi avisado.")).toBeVisible();
    await page.goto("/forum/t/s60-t5-2012-dando-trancos-na-troca-de-marcha-1031");
    await expect(page.getByText(/Pergunta boba/)).toHaveCount(0);

    // 3. The selling reply held by three reports: refuse it.
    const ad = admin
      .getByRole("region", { name: /Denúncias abertas/ })
      .getByRole("listitem")
      .filter({ hasText: "pecas.baratas" });
    await ad.getByRole("button", { name: "Recusar" }).click();
    await expect(admin.getByText(/Post recusado/)).toBeVisible();

    // 4. The spam account: ban it and hide everything it posted.
    await admin.goto("/admin/moderacao/membros/oportunidade.ja");
    await a11y(admin);
    await admin.getByLabel("Sanção", { exact: true }).selectOption("ban");
    await admin.getByLabel("Motivo (vai para o membro)").fill("Conta de spam");
    await admin.getByLabel(/Ocultar todos os posts/).check();
    await admin.getByRole("button", { name: "Aplicar" }).click();
    await expect(admin.getByText("Sanção aplicada. O membro foi avisado.")).toBeVisible();
    await expect(
      admin.getByRole("region", { name: "Sanções" }).getByText("Banimento", { exact: true }),
    ).toBeVisible();
    await admin.goto("/admin/moderacao");
    await expect(admin.getByText("Renda extra para donos de Volvo")).toHaveCount(0);
    await expect(admin.getByText(/baniu um membro/)).toBeVisible();
  });

  test("membro denuncia, equipe suspende e a conta para de publicar", async ({ browser }) => {
    const handle = `denuncia.${unique()}`;
    const reader = await member(browser, handle);
    await reader.goto("/forum/t/barulho-no-erad-do-xc60-t8-2019-1042");
    const ricardo = reader
      .locator("article")
      .filter({ hasText: "Passei exatamente por isso" })
      .filter({ hasNotText: "escreveu:" });
    await ricardo.getByRole("link", { name: "Denunciar" }).click();
    await expect(reader.getByRole("heading", { level: 1, name: "Denunciar" })).toBeVisible();
    await a11y(reader);
    await reader.getByLabel("Fora do assunto ou da área").check();
    await reader.getByLabel("Detalhes (opcional)").fill("Teste de denúncia do e2e.");
    await reader.getByRole("button", { name: "Enviar denúncia" }).click();
    await expect(reader.getByText("Denúncia enviada. Obrigado!")).toBeVisible();

    const admin = await panel(browser);
    await admin.goto("/admin/moderacao");
    const item = admin
      .getByRole("region", { name: /Denúncias abertas/ })
      .getByRole("listitem")
      .filter({ hasText: "Teste de denúncia do e2e." })
      .filter({ has: admin.getByRole("button", { name: "Arquivar denúncias" }) });
    await expect(item).toBeVisible();
    await item.getByRole("button", { name: "Arquivar denúncias" }).click();
    await expect(admin.getByText("Denúncias arquivadas.")).toBeVisible();

    await admin.goto(`/admin/moderacao/membros/${handle}`);
    await admin.getByLabel("Sanção", { exact: true }).selectOption("suspension");
    await admin.getByLabel("Dias de suspensão").fill("3");
    await admin.getByLabel("Motivo (vai para o membro)").fill("Teste de suspensão");
    await admin.getByRole("button", { name: "Aplicar" }).click();
    await expect(admin.getByText("Sanção aplicada. O membro foi avisado.")).toBeVisible();

    await reader.goto("/forum/t/barulho-no-erad-do-xc60-t8-2019-1042");
    await expect(reader.getByText("Você não pode responder agora")).toBeVisible();
    await expect(reader.getByText(/suspensa até \d{2}\/\d{2}\/\d{4}/).first()).toBeVisible();
    await reader.goto("/conta/notificacoes");
    await expect(reader.getByText(/Sua conta foi suspensa até/)).toBeVisible();
    await reader.goto("/conta");
    await expect(reader.getByText("Conta suspensa")).toBeVisible();

    await admin.goto(`/admin/moderacao/membros/${handle}`);
    await admin.getByRole("button", { name: "Revogar" }).click();
    await expect(admin.getByText("Sanção revogada.")).toBeVisible();
  });

  test("anti-spam: e-mail temporário, campo armadilha e termo bloqueado", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    const id = unique();
    await signUp(page, `temp.${id}`, `temp.${id}@mailinator.com`);
    await expect(page.getByText(/endereços temporários não são aceitos/)).toBeVisible();

    // A robot fills the hidden field: same answer as usual, but no account.
    await page.goto("/cadastro");
    await page.getByLabel("Nome", { exact: true }).fill("Robô");
    await page.getByLabel("Apelido").fill(`robo.${id}`);
    await page.getByLabel("E-mail").fill(`robo.${id}@example.com`);
    await page.getByLabel("Senha", { exact: true }).fill("senha-boa-123");
    await page.getByRole("checkbox", { name: /Li e aceito/ }).check();
    const trap = page.locator('input[name="website"]');
    await trap.fill("http://spam.example", { force: true });
    await expect(trap).toHaveValue("http://spam.example");
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect(page.getByText(/Conta criada\. Enviamos um link/)).toBeVisible();
    await expect(page.getByRole("link", { name: "abrir o link do e-mail" })).toHaveCount(0);
    await page.goto(`/u/robo.${id}`);
    await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();

    // A blocked term is refused before it reaches anyone.
    const newbie = await member(browser, `novo.${id}`);
    // (a new member's first topic is the introduction: the form offers only Apresentações)
    await newbie.goto("/forum/novo?categoria=geral");
    await newbie.getByLabel("Título").fill("Ganhe dinheiro com o seu carro");
    await newbie.getByRole("textbox", { name: "Texto" }).click();
    await newbie.keyboard.type("Texto qualquer.");
    await newbie.getByRole("button", { name: "Publicar tópico" }).click();
    await expect(newbie.getByText(/termo que não é permitido/)).toBeVisible();
    // and an outside link waits for the first level
    await newbie.getByLabel("Título").fill("Vídeo do barulho no meu carro");
    await expect(newbie.getByText(/comece pela sua apresentação em Apresentações/)).toBeVisible();
  });
});
