import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import postgres from "postgres";

import { loadLocalEnv } from "../../scripts/db/lib";

loadLocalEnv();

const a11y = async (page: Page) => {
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

/** A translated release waiting for review (what translate-releases leaves behind). */
async function draftRelease(n: string) {
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
  try {
    const [author] = await sql<
      { id: string }[]
    >`select id from mbs.profiles where handle = 'redacao'`;
    const body = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Texto traduzido do release." }] },
      ],
    };
    const url = `https://news.cision.com/volvo-cars-global/r/e2e-${n},c7${n}`;
    const [post] = await sql<{ id: string }[]>`
      insert into mbs.posts (type, status, slug, title, dek, body, body_text, author_id, is_press_release,
        source_name, source_url)
      values ('news', 'draft', ${`release-e2e-${n}`}, ${`Release traduzido ${n}`}, 'Linha fina do release.',
        ${sql.json(body)}, 'Texto traduzido do release.', ${author!.id}, true, 'Volvo Cars Global', ${url})
      returning id`;
    const [release] = await sql<{ id: string }[]>`
      insert into mbs.press_releases (original_url, title, blocks, status, attempts, post_id, translation)
      values (${url}, ${`Original release ${n}`},
        ${sql.json([{ kind: "paragraph", text: "Original English text of the release." }])},
        'drafted', 1, ${post!.id}, ${sql.json({ notes: "Conferir o número de unidades." })})
      returning id`;
    return { releaseId: release!.id, postId: post!.id };
  } finally {
    await sql.end();
  }
}

test("lista de releases e revisão lado a lado do release publicado", async ({ page, isMobile }) => {
  await signIn(page);
  await page.goto("/admin/releases");
  await expect(page.getByRole("heading", { name: "Press releases", level: 1 })).toBeVisible();
  await expect(page.getByText("O pipeline ainda não está completo neste ambiente")).toBeVisible();
  await expect(page.getByText("Ignorado (remetente desconhecido)")).toBeVisible();
  await a11y(page);

  const link = page.getByRole("link", {
    name: "Volvo Cars trains Hexagon Robotics’ humanoids for manufacturing",
  });
  await page.goto((await link.getAttribute("href"))!);
  await expect(page.getByRole("heading", { name: "Original em inglês" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Why the human shape?" })).toBeVisible();
  await expect(page.getByText("Este release já foi publicado.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Título", exact: true })).toHaveValue(
    "Volvo Cars treina robôs humanoides da Hexagon na fábrica de Ghent",
  );
  // No AI key in the tests: no "translate now", no suggestions.
  await expect(page.getByRole("button", { name: "Traduzir agora" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Sugerir/ })).toHaveCount(0);
  if (isMobile) {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
  await a11y(page);
});

test.describe("releases (escritas só no desktop)", () => {
  test.skip(({ isMobile }) => isMobile, "As escritas rodam uma vez, no desktop.");
  test.describe.configure({ mode: "serial" });

  test("revisa um rascunho de release e publica", async ({ page }) => {
    const { releaseId } = await draftRelease("1");
    await signIn(page);
    await page.goto(`/admin/releases/${releaseId}`);
    await expect(page.getByText("Conferir o número de unidades.")).toBeVisible();
    await expect(page.getByText("Original English text of the release.")).toBeVisible();

    await page
      .getByRole("textbox", { name: "Título", exact: true })
      .fill("Release revisado e publicado");
    await page.getByRole("button", { name: "Publicar agora" }).click();
    await expect(page.getByText("Publicado. Já está no site.")).toBeVisible();

    await page.goto("/noticias/release-e2e-1");
    await expect(page.getByRole("heading", { name: "Release revisado e publicado" })).toBeVisible();
    await expect(page.getByText("Texto traduzido do release.")).toBeVisible();
  });

  test("descarta um release e o traz de volta para a fila", async ({ page }) => {
    const { releaseId, postId } = await draftRelease("2");
    await signIn(page);
    await page.goto(`/admin/releases/${releaseId}`);
    await page.getByRole("button", { name: "Descartar release" }).click();
    await expect(page.getByText(/Release descartado\./)).toBeVisible();
    await expect(page.getByText("Ainda não há rascunho.")).toBeVisible();
    const res = await page.goto(`/admin/posts/${postId}`);
    await expect(page.getByRole("textbox", { name: "Título", exact: true })).toHaveCount(0);
    expect(res?.status()).toBeLessThan(500);

    await page.goto(`/admin/releases/${releaseId}`);
    await page.getByRole("button", { name: "Trazer de volta para a fila" }).click();
    await expect(page.getByText(/Release de volta na fila/)).toBeVisible();
    await expect(page.getByText("Aguardando tradução.")).toBeVisible();
  });

  test("edita o glossário", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/releases/glossario");
    const add = page.getByRole("form", { name: "Novo termo" });
    await add.getByLabel("Termo em inglês").fill("Care by Volvo");
    await add.getByLabel("Manter como está (não traduzir)").check();
    await add.getByRole("button", { name: "Adicionar termo" }).click();
    await expect(page.getByText("Termo salvo.")).toBeVisible();

    const row = page.getByRole("form", { name: "Termo Care by Volvo" });
    await row.getByLabel("Manter como está (não traduzir)").uncheck();
    await row.getByLabel("Tradução").fill("assinatura Care by Volvo");
    await row.getByRole("button", { name: "Salvar Care by Volvo" }).click();
    await expect(page.getByText("Termo salvo.")).toBeVisible();
    await expect(
      page.getByRole("form", { name: "Termo Care by Volvo" }).getByLabel("Tradução"),
    ).toHaveValue("assinatura Care by Volvo");

    await page.getByRole("button", { name: "Excluir Care by Volvo" }).click();
    await expect(page.getByText("Termo excluído.")).toBeVisible();
    await expect(page.getByRole("form", { name: "Termo Care by Volvo" })).toHaveCount(0);
    await a11y(page);
  });

  test("cadastra uma fonte de releases", async ({ page }) => {
    await signIn(page);
    await page.goto("/admin/releases/fontes");
    // Sources are reference data (not reset by the seed): a new name every run.
    const name = `Volvo Cars Brasil ${Date.now()}`;
    const form = page.getByRole("form", { name: "Nova fonte" });
    await form.getByLabel("Nome (no painel)").fill(name);
    await form.getByLabel("Remetente").fill("@volvocars.com");
    await form.getByLabel("Nome da fonte (no post)").fill("Volvo Car Brasil");
    await form.getByRole("button", { name: "Adicionar fonte" }).click();
    await expect(page.getByText("Fonte salva.")).toBeVisible();
    await expect(page.getByRole("form", { name: `Fonte ${name}` })).toBeVisible();
    await a11y(page);
  });
});
