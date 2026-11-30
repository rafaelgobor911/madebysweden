import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, test } from "@playwright/test";
import sharp from "sharp";

// The forum end to end (Phase 5), on the local stand-in for Supabase Auth: two
// members talk in a topic; a team member (ADMIN_EMAILS in playwright.config)
// uses the staff tools.

const a11y = async (page: Page) => {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
};

const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Signs up, follows the confirmation link (shown on screen in demo mode) and lands in /conta. */
async function member(browser: Browser, who: { name: string; handle: string; email: string }) {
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
async function panel(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin/entrar");
  await page.getByRole("button", { name: "Entrar com o login de teste" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  return page;
}

/** Approves, in the moderation queue, the pending post that contains `text`. */
async function approve(admin: Page, text: string) {
  await admin.goto("/admin/moderacao");
  const item = admin.getByRole("listitem").filter({ hasText: text }).first();
  await item.getByRole("button", { name: "Aprovar" }).click();
  await expect(admin.getByText("Post aprovado.")).toBeVisible();
}

/** A new member's first post is their introduction, approved by the team (D-100). */
async function introduce(page: Page, admin: Page, handle: string) {
  await page.goto("/forum/novo?categoria=hibridos-t8");
  await expect(page.getByText(/comece pela sua apresentação/)).toBeVisible();
  const title = `Olá, sou ${handle}`;
  await page.getByLabel("Título").fill(title);
  await type(page, "Texto", "Cheguei agora: tenho um Volvo e quero aprender com vocês.");
  await page.getByRole("button", { name: "Publicar tópico" }).click();
  await expect(page.getByText("Aguardando aprovação da equipe").first()).toBeVisible();
  await approve(admin, title);
}

async function type(page: Page, editorName: string, text: string) {
  const editor = page.getByRole("textbox", { name: editorName });
  await editor.click();
  await page.keyboard.type(text);
}

test("busca do fórum encontra pela resposta e filtra por modelo", async ({ page }) => {
  await page.goto("/forum/busca?q=atualiza%C3%A7%C3%A3o");
  await expect(page.getByRole("link", { name: /Barulho no ERAD do XC60 T8 2019/ })).toBeVisible();
  await page.getByLabel("Modelo").selectOption("ex30");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByRole("heading", { name: "Nenhum tópico encontrado" })).toBeVisible();
});

test("hub do modelo e perfil mostram o fórum de verdade", async ({ page }) => {
  await page.goto("/modelos/xc60");
  await expect(page.getByRole("link", { name: /Barulho no ERAD do XC60 T8 2019/ })).toBeVisible();
  await page.goto("/u/marina.c");
  await expect(page.getByRole("heading", { name: "No fórum" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Barulho no ERAD/ }).first()).toBeVisible();
  // the guide links to its topic, and the topic back to the guide
  await page.goto("/guias/erad-t8-quando-trocar-o-fluido");
  await page.getByRole("link", { name: "Ir para a discussão" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Barulho no ERAD");
  await expect(page.getByRole("link", { name: /Quando trocar o fluido do ERAD/ })).toBeVisible();
});

test("visitante vê o convite para entrar e é levado ao login ao abrir tópico", async ({ page }) => {
  await page.goto("/forum/t/barulho-no-erad-do-xc60-t8-2019-1042");
  await expect(page.getByText("Quer responder?")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Curtir/ })).toHaveCount(0);
  await page.goto("/forum/novo");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fforum%2Fnovo/);
});

test.describe("fórum (escritas só no desktop)", () => {
  test.skip(({ isMobile }) => isMobile, "As escritas rodam uma vez, no desktop.");

  test("pergunta com foto, resposta com menção, notificação, solução, citação e edição", async ({
    browser,
  }) => {
    // two sign-ups, two introductions and the whole conversation
    test.setTimeout(120_000);
    const id = unique();
    const asker = { name: "Paula Teste", handle: `paula.${id}`, email: `paula.${id}@example.com` };
    const helper = { name: "Caio Teste", handle: `caio.${id}`, email: `caio.${id}@example.com` };
    const title = `Ruído na suspensão do XC90 ${id}`;

    // Paula introduces herself (approved by the team), then opens a technical
    // question with a photo and her car.
    const admin = await panel(browser);
    const pa = await member(browser, asker);
    await pa.goto("/forum/t/barulho-no-erad-do-xc60-t8-2019-1042");
    await expect(pa.getByText("Comece se apresentando")).toBeVisible();
    await introduce(pa, admin, asker.handle);
    await pa.goto("/forum/novo?categoria=hibridos-t8");
    await expect(pa.getByLabel("Área do fórum")).toHaveValue(/[0-9a-f-]{36}/);
    await pa.getByLabel(/Pergunta técnica/).check();
    await pa.getByLabel("Título").fill(title);
    await type(pa, "Texto", "O barulho aparece nas lombadas, do lado direito.");
    const photo = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: "#4a6b5d" },
    })
      .jpeg()
      .toBuffer();
    await pa
      .getByLabel("Enviar imagem")
      .setInputFiles({ name: "suspensao.jpg", mimeType: "image/jpeg", buffer: photo });
    await expect(pa.getByRole("textbox", { name: "Texto" }).locator("figure img")).toBeVisible();
    await pa.getByLabel("Modelo").selectOption("xc90");
    await pa.getByLabel("Ano", { exact: true }).fill("2018");
    await pa.getByLabel("Motor ou versão").fill("T8");
    await a11y(pa);
    await pa.getByRole("button", { name: "Publicar tópico" }).click();
    await expect(pa).toHaveURL(/\/forum\/t\/ruido-na-suspensao-do-xc90-[a-z0-9-]+-\d+$/);
    const topicPath = new URL(pa.url()).pathname;
    await expect(pa.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(pa.getByText("XC90 (2ª geração)")).toBeVisible();
    await expect(pa.locator("#topico picture img")).toBeVisible();
    await expect(pa.getByRole("button", { name: "Deixar de seguir" })).toBeVisible();
    // after the introduction, posts go straight out
    await expect(pa.getByText("Aguardando aprovação da equipe")).toHaveCount(0);
    await a11y(pa);

    // Caio introduces himself, likes the question and replies mentioning Paula.
    const pb = await member(browser, helper);
    await introduce(pb, admin, helper.handle);
    await pb.goto(topicPath);
    await pb
      .getByRole("button", { name: /^Curtir/ })
      .first()
      .click();
    await expect(pb.getByRole("button", { name: /^Curtir\s*1/ }).first()).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await type(pb, "Responder", `Verifique as buchas da bandeja, @${asker.handle}.`);
    await pb.getByRole("button", { name: "Enviar resposta" }).click();
    await expect(pb).toHaveURL(/#post-[0-9a-f-]{36}$/);
    await expect(pb.getByRole("link", { name: `@${asker.handle}` })).toHaveAttribute(
      "href",
      `/u/${asker.handle}`,
    );

    // Paula sees the badge, opens the notification and marks the solution.
    await pa.goto("/forum");
    await pa.getByRole("link", { name: /notificaç(ão|ões) novas?/ }).click();
    await expect(pa).toHaveURL(/\/conta\/notificacoes$/);
    await a11y(pa);
    await pa.getByRole("link", { name: new RegExp(`${helper.handle} mencionou você em`) }).click();
    await expect(pa).toHaveURL(/#post-[0-9a-f-]{36}$/);
    await pa.getByRole("button", { name: "Marcar como solução" }).click();
    await expect(pa.getByText("Este tópico tem uma solução")).toBeVisible();
    await expect(pa.getByText("Solução aceita")).toBeVisible();

    // She quotes the answer.
    await pa.getByRole("link", { name: "Citar" }).first().click();
    await expect(pa.getByText(`Citando ${helper.handle}`)).toBeVisible();
    await type(pa, "Responder", "Obrigada! Eram as buchas.");
    await pa.getByRole("button", { name: "Enviar resposta" }).click();
    await expect(pa.getByText(`${helper.handle} escreveu:`)).toBeVisible();
    await expect(pa.locator("article").getByText("Obrigada! Eram as buchas.")).toBeVisible();
    // the editor is empty again and the draft is gone
    await expect(pa.getByRole("textbox", { name: "Responder" })).not.toContainText("Obrigada");

    // She edits the title: the address follows, the old one still works.
    await pa.goto(`${topicPath}/editar`);
    await pa.getByLabel("Título").fill(`${title} (resolvido)`);
    await pa.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(pa.getByRole("heading", { level: 1 })).toHaveText(`${title} (resolvido)`);
    await expect(pa).toHaveURL(/-resolvido-\d+$/);
    await pa.goto(topicPath);
    await expect(pa).toHaveURL(/-resolvido-\d+$/);

    // Caio got the solution notification; the search finds the topic by his reply.
    await pb.goto("/conta/notificacoes");
    await expect(pb.getByText(/marcou a sua resposta como solução/)).toBeVisible();
    await pb.goto(`/forum/busca?q=${encodeURIComponent("buchas bandeja")}&resolvido=1`);
    await expect(pb.getByRole("link", { name: `${title} (resolvido)` })).toBeVisible();
  });

  test("seguir área, aviso da equipe, fixar, fechar, mover e ocultar", async ({ browser }) => {
    const id = unique();
    const staff = await member(browser, {
      name: "Moderação Teste",
      handle: `moderacao.${id}`,
      email: "moderacao.teste@example.com",
    });
    const reader = await member(browser, {
      name: "Leitor Teste",
      handle: `leitor.${id}`,
      email: `leitor.${id}@example.com`,
    });

    // The reader follows the team-only area; members can't open topics there.
    await reader.goto("/forum/avisos");
    await expect(reader.getByRole("link", { name: "Novo tópico" })).toHaveCount(0);
    await reader.getByRole("button", { name: "Seguir a área" }).click();
    await expect(reader.getByRole("button", { name: "Deixar de seguir a área" })).toBeVisible();

    // The team posts a notice there.
    const title = `Manutenção do site ${id}`;
    await staff.goto("/forum/novo?categoria=avisos");
    await staff.getByLabel("Título").fill(title);
    await type(staff, "Texto", "O fórum fica em manutenção no domingo, das 2h às 4h.");
    await staff.getByRole("button", { name: "Publicar tópico" }).click();
    await expect(staff.getByRole("heading", { level: 1 })).toHaveText(title);
    const topicPath = new URL(staff.url()).pathname;
    await expect(staff.getByRole("heading", { name: "Ferramentas da equipe" })).toBeVisible();

    await reader.goto("/conta/notificacoes");
    await expect(reader.getByText(new RegExp(`abriu um tópico:\\s*${title}`))).toBeVisible();

    // Pin and close: the reader can't reply any more.
    await staff.getByRole("button", { name: "Fixar" }).click();
    await expect(staff.getByRole("button", { name: "Desafixar" })).toBeVisible();
    await staff.getByRole("button", { name: "Fechar" }).click();
    await expect(staff.getByRole("button", { name: "Reabrir" })).toBeVisible();
    await reader.goto(topicPath);
    await expect(reader.getByText("Este tópico não recebe mais respostas.")).toBeVisible();
    await expect(reader.getByRole("textbox", { name: "Responder" })).toHaveCount(0);

    // Move to "Geral", then hide.
    await staff.getByLabel("Mover para").selectOption({ label: "Geral" });
    await staff.getByRole("button", { name: "Mover" }).click();
    await expect(
      staff.getByRole("navigation", { name: "Trilha de navegação" }).getByRole("link", {
        name: "Geral",
      }),
    ).toBeVisible();
    staff.once("dialog", (d) => d.accept());
    await staff.getByRole("button", { name: "Ocultar" }).click();
    await expect(staff).toHaveURL(/\/forum$/);
    await reader.goto(topicPath);
    await expect(reader.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  });
});
