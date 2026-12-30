import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { squareDocument } from "@tafsila/test-fixtures";
import { projectLocale } from "./support/app";
import { createDrawingStore } from "./support/document-store";
import { answerEditor, cutLine, expectStatus, nudgeNode, openEditorAt } from "./support/editor";
import { shoot } from "./support/shoot";

/** Issue #551: a drawing without a design opens by its own id, is saved and exported (FR-EDIT-05, FR-EDIT-10). */
const PIECE = "square";
const TITLE = "Imported skirt";
const IMPORTED = {
  ...squareDocument,
  title: TITLE,
  origin: { kind: "import", fileType: "svg", scale: 1 },
} as const;

test("opens a drawing of its own, saves an edit and exports it", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  const store = createDrawingStore({ ...IMPORTED });
  await answerEditor(page, store);
  const asked: string[] = [];
  page.on("request", (request) => asked.push(new URL(request.url()).pathname));
  const path = `/${locale}/dev/workshop/pattern-editor/drawing`;
  await openEditorAt(page, path);
  await expect(page.getByTestId("pattern-editor")).toContainText(TITLE);
  await expect(page.getByTestId("editor-variables")).toContainText(t.patternEditor.variables.none);
  // It has no design to differ from.
  await expect(page.getByTestId("editor-edited")).toHaveCount(0);
  await shoot(page, `drawing-${locale}`);
  const start = await cutLine(page, PIECE);
  await nudgeNode(page, PIECE);
  await expectStatus(page, "unsaved");
  await expectStatus(page, "saved");
  await expect.poll(() => cutLine(page, PIECE)).not.toBe(start);
  const edited = await cutLine(page, PIECE);
  expect(store.document!.origin).toEqual(IMPORTED.origin);
  await expect(page.getByTestId("editor-edited")).toHaveCount(0);
  expect(asked.filter((path) => /\/api\/(designs|versions)/.test(path))).toEqual([]);

  await page.reload();
  await expect.poll(() => cutLine(page, PIECE), { timeout: 30_000 }).toBe(edited);

  await page.getByTestId("editor-export").click();
  await page.getByTestId("export-option-svg").check();
  const download = page.waitForEvent("download");
  await page.getByTestId("export-start").click();
  const confirm = page.getByTestId("export-anyway");
  await expect(confirm.or(page.getByTestId("export-done"))).toBeVisible({ timeout: 20_000 });
  if (await confirm.isVisible()) await confirm.click();
  const file = await download;
  expect(file.suggestedFilename()).toContain("v1");
  expect(await readFile(await file.path(), "utf8")).toContain('id="piece-square-stitch"');
});
