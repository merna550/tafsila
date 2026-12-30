import { expect, test, type Page } from "@playwright/test";
import { projectLocale } from "./support/app";
import { createDocumentStore, type DocumentStore } from "./support/document-store";
import { answerEditor, cutLine, expectStatus, nudgeNode, openEditorAt } from "./support/editor";
import * as files from "./support/hostile-svg";
import { shoot } from "./support/shoot";

/** Issue #551: the import dialog and the list of imported files (FR-EDIT-10, board EditorDraw). */
const FILE_NAME = "skirt-front.svg";
/** Two pieces, a text and a small mark. */
const TWO_PIECES = files.svg(
  '<rect id="Front" width="200" height="300"/><rect id="Back" x="250" width="100" height="300"/><text>x</text><path d="M10 10h20"/>',
);
/** One piece in a file without a real unit: 200 pixels. */
const NO_UNIT =
  '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500"><rect width="200" height="100"/></svg>';

/**
 * Opens the page with an empty store and the dialog on it.
 *
 * @param page - The page.
 * @param locale - Language of the route.
 * @returns The store.
 */
async function openDialog(page: Page, locale: string): Promise<DocumentStore> {
  const store = { ...createDocumentStore("", ""), versionId: null };
  await answerEditor(page, store);
  await page.goto(`/${locale}/dev/workshop/pattern-import`);
  await expect(page.getByTestId("imported-drawings")).toContainText(
    projectLocale(test.info()).t.patternImport.list.empty,
  );
  await page.getByTestId("import-open").click();
  await expect(page.getByTestId("import-dialog")).toBeVisible();
  return store;
}

/**
 * Chooses a file.
 *
 * @param page - The page.
 * @param content - The file.
 * @param name - Its name.
 */
async function choose(page: Page, content: string | Buffer, name = FILE_NAME): Promise<void> {
  const buffer = typeof content === "string" ? Buffer.from(content) : content;
  await page.getByTestId("import-file").setInputFiles({ name, mimeType: "image/svg+xml", buffer });
}

test("imports a file only after she says which line it is, opens it, finds it again and deletes it", async ({
  page,
}, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  const store = await openDialog(page, locale);
  await choose(page, TWO_PIECES);
  await expect(page.getByTestId("import-summary")).toContainText(FILE_NAME);
  await expect(page.getByTestId("import-pieces").getByRole("listitem")).toHaveCount(2);
  await expect(page.getByTestId("import-width")).toHaveValue("20");
  await expect(page.getByTestId("import-left-out")).toBeVisible();
  // Nothing is chosen for her.
  for (const line of ["with", "without"])
    await expect(page.getByTestId(`import-line-${line}`)).not.toBeChecked();
  const submit = page.getByTestId("import-submit");
  await expect(submit).toBeDisabled();
  await expect(page.getByTestId("import-open-question")).toHaveText(t.patternImport.open.line);
  await shoot(page, `import-dialog-${locale}`);

  await page.getByTestId("import-width").fill("40");
  await page.getByTestId("import-line-without").click();
  // Without a session the server answers with the sign-in page, but the editor is what is asked for.
  const editor = page.waitForRequest(/\/drawings\/[0-9a-f-]{36}\/edit/);
  await submit.click();
  await editor;
  const stored = store.document!;
  expect(stored).toMatchObject({ title: FILE_NAME, origin: { kind: "import", fileType: "svg", scale: 2 } });
  expect(stored.pieces.map((piece) => piece.name.en)).toEqual(["Front", "Back"]);
  expect(Math.max(...stored.pieces[0]!.nodes.map((node) => node.at.x))).toBeCloseTo(400, 3);

  // A phone shows a drawing but does not edit it (ADR-550).
  if (testInfo.project.name.endsWith("desktop")) {
    await openEditorAt(page, `/${locale}/dev/workshop/pattern-editor/drawing`);
    await nudgeNode(page, "p1");
    await expectStatus(page, "unsaved");
    await expectStatus(page, "saved");
    const edited = await cutLine(page, "p1");
    await page.reload();
    await expect.poll(() => cutLine(page, "p1"), { timeout: 30_000 }).toBe(edited);
  }

  await page.goto(`/${locale}/dev/workshop/pattern-import`);
  const row = page.getByTestId("imported-drawing");
  await expect(row).toContainText(FILE_NAME);
  await shoot(page, `import-list-${locale}`);
  await row
    .getByRole("button", { name: t.patternImport.list.deleteNamed.replace("{title}", FILE_NAME) })
    .click();
  await page.getByTestId("delete-drawing").click();
  await expect(page.getByTestId("imported-drawings")).toContainText(t.patternImport.list.empty);
  expect(store.document).toBeNull();
});

test("a line with an allowance becomes a stitch line inside, and the cut line stays the one of the file", async ({
  page,
}, testInfo) => {
  const store = await openDialog(page, projectLocale(testInfo).locale);
  await choose(page, TWO_PIECES);
  await page.getByTestId("import-line-with").click();
  await page.getByTestId("import-allowance").fill("0");
  await expect(page.getByTestId("import-submit")).toBeDisabled();
  await page.getByTestId("import-allowance").fill("1.5");
  await page.getByTestId("import-submit").click();
  await expect.poll(() => store.document).not.toBeNull();
  const [front] = store.document!.pieces;
  expect(Math.max(...front!.nodes.map((node) => node.at.x))).toBeCloseTo(170, 1);
  expect(store.document!.settings.seamAllowanceMm.other).toBe(15);
});

test("a piece without room for a stitch line is reported before anything is stored", async ({
  page,
}, testInfo) => {
  const store = await openDialog(page, projectLocale(testInfo).locale);
  await choose(page, files.svg('<rect width="200" height="300"/><rect x="250" width="15" height="300"/>'));
  await page.getByTestId("import-line-with").click();
  await page.getByTestId("import-submit").click();
  await expect(page.getByTestId("import-refused-pieces")).toBeVisible();
  await expect(page.getByTestId("import-pieces").getByRole("checkbox").nth(1)).not.toBeChecked();
  expect(store.document).toBeNull();
  await page.getByTestId("import-submit").click();
  await expect.poll(() => store.document?.pieces.length).toBe(1);
});

test("a file without a unit cannot be imported before its size is confirmed", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  await openDialog(page, locale);
  await choose(page, NO_UNIT);
  await expect(page.getByTestId("import-size-warning")).toBeVisible();
  await page.getByTestId("import-line-without").click();
  await expect(page.getByTestId("import-submit")).toBeDisabled();
  await page.getByTestId("import-check").click();
  await expect(page.getByTestId("import-submit")).toBeEnabled();
  await shoot(page, `import-size-${locale}`);
  await page.getByTestId("import-width").fill("30");
  await expect(page.getByTestId("import-submit")).toBeDisabled();
});

for (const [name, content] of [
  ["a style sheet that moves something", files.STYLED],
  ["shapes that no program shows", files.UNSEEN_BY_STYLE],
] as const) {
  test(`warns about ${name} and waits until she checked the pieces`, async ({ page }, testInfo) => {
    const { locale, t } = projectLocale(testInfo);
    await openDialog(page, locale);
    await choose(page, content);
    await expect(page.getByTestId("import-style-warning")).toContainText(t.patternImport.size.stylesTitle);
    await page.getByTestId("import-line-without").click();
    await expect(page.getByTestId("import-submit")).toBeDisabled();
    await expect(page.getByTestId("import-open-question")).toHaveText(t.patternImport.open.check);
    await page.getByTestId("import-check").click();
    await expect(page.getByTestId("import-submit")).toBeEnabled();
    await shoot(page, `import-styles-${locale}`);
  });
}

test("refused files say why, and another file can follow", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  await openDialog(page, locale);
  const refusal = page.getByTestId("import-refusal");
  for (const [name, code, content] of files.REFUSED) {
    if (code === "IMPORT_OUT_OF_RANGE" || name === "thousands of traced corners") continue;
    await choose(page, content);
    await expect(refusal).toContainText(
      t.patternImport.problems[code as keyof typeof t.patternImport.problems].title,
      { timeout: 20_000 },
    );
    await expect(page.getByTestId("import-submit")).toHaveCount(0);
    if (code === "IMPORT_HAS_ENTITIES") {
      await page.getByRole("button", { name: t.patternImport.refusal.why }).click();
      await expect(page.getByText(t.patternImport.refusal.reason)).toBeVisible();
      await shoot(page, `import-unsafe-${locale}`);
    }
    if (code === "IMPORT_TOO_LARGE") await shoot(page, `import-large-${locale}`);
    await choose(page, files.svg(files.SQUARE));
    await expect(page.getByTestId("import-summary")).toBeVisible();
  }
});

test("the dialog shows a file with every active element from numbers only", async ({ page }, testInfo) => {
  await openDialog(page, projectLocale(testInfo).locale);
  await choose(page, files.svg(files.SQUARE));
  await expect(page.getByTestId("import-summary")).toBeVisible();
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("dialog", (dialog) => requests.push(`dialog ${dialog.message()}`));
  await choose(page, files.EVERY_ACTIVE_ELEMENT, '<img src=x onerror="window.hacked=1">.svg');
  await expect(page.getByTestId("import-summary")).toContainText("<img src=x");
  await expect(page.getByTestId("import-style-warning")).toBeVisible();
  await choose(page, files.MISLEADING_NAMES);
  await expect(page.getByTestId("import-pieces")).toContainText("<img src=x onerror=hacked=1>");
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => (window as { hacked?: unknown }).hacked)).toBeUndefined();
  await expect(
    page.getByTestId("import-dialog").locator("script, image, img, iframe, foreignObject, use, style, a"),
  ).toHaveCount(0);
});

test("closing forgets the file", async ({ page }, testInfo) => {
  await openDialog(page, projectLocale(testInfo).locale);
  await choose(page, TWO_PIECES);
  await page.getByTestId("import-line-with").click();
  await page.keyboard.press("Escape");
  await page.getByTestId("import-open").click();
  await expect(page.getByTestId("import-summary")).toHaveCount(0);
  await choose(page, TWO_PIECES);
  await expect(page.getByTestId("import-line-with")).not.toBeChecked();
});
