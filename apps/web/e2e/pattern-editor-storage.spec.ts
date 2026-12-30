import { expect, test } from "@playwright/test";
import { projectLocale } from "./support/app";
import { createEditorStore, cutLine, expectStatus, nudgeNode, openEditor } from "./support/editor";
import { shoot } from "./support/shoot";

/** Issue #575: the editor saves by itself, keeps versions and never overwrites another page (FR-EDIT-04). */
const PIECE = "bodice-front";

test("saves an edit by itself and opens it again", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  const store = createEditorStore();
  await openEditor(page, locale, store);
  const start = await cutLine(page, PIECE);
  await nudgeNode(page, PIECE);
  await expectStatus(page, "unsaved");
  await expectStatus(page, "saved");
  expect(store.revision).toBe(2);
  await expect.poll(() => cutLine(page, PIECE)).not.toBe(start);
  const edited = await cutLine(page, PIECE);

  // Undoing everything is saved too; the server would refuse a drawing whose mark was taken off.
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+s");
  await expectStatus(page, "saved");
  await expect.poll(() => store.revision).toBe(3);
  expect(store.document!.origin).toMatchObject({ detached: true });
  await page.keyboard.press("Control+Shift+z");
  await page.keyboard.press("Control+s");
  await expect.poll(() => store.revision).toBe(4);

  await page.reload();
  await expect(page.getByTestId("editor-edited")).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => cutLine(page, PIECE)).toBe(edited);
});

test("keeps, restores and deletes versions", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  const store = createEditorStore();
  await openEditor(page, locale, store);
  const start = await cutLine(page, PIECE);
  await nudgeNode(page, PIECE);
  // No waiting for the autosave: keeping a version saves first.
  await page.getByTestId("editor-versions").click();
  const rows = page.getByTestId("document-version");
  await expect(rows).toHaveCount(1);
  await expect(rows.getByTestId("delete-document-version")).toHaveCount(0);
  await page.getByTestId("keep-document-version").click();
  await expect(rows).toHaveCount(2);
  expect(store.revision).toBe(2);
  await shoot(page, `versions-${locale}`);

  await rows.last().getByTestId("restore-document-version").click();
  await expect(rows).toHaveCount(3);
  await expect.poll(() => cutLine(page, PIECE)).toBe(start);

  await rows.first().getByTestId("delete-document-version").click();
  await page.getByTestId("confirm-delete-version").click();
  await expect(rows).toHaveCount(2);
  // The sheet stays open while something runs.
  await expect(page.getByTestId("keep-document-version")).toBeEnabled();
  await page.getByRole("button", { name: t.patternEditor.versions.close, exact: true }).first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByTestId("editor-edited")).toHaveCount(0);
  await expect(page.getByTestId("editor-undo")).toHaveAttribute("aria-disabled", "true");

  // Edits go on from the restored state.
  await nudgeNode(page, PIECE);
  await expectStatus(page, "unsaved");
  await expectStatus(page, "saved");
});

test("asks which drawing to go on with when another tab saved first", async ({ page, context }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  const store = createEditorStore();
  const other = await context.newPage();
  await openEditor(page, locale, store);
  await openEditor(other, locale, store);
  await nudgeNode(other, PIECE);
  await expectStatus(other, "unsaved");
  await expectStatus(other, "saved");
  const theirs = store.document;

  await nudgeNode(page, "skirt-front");
  await expectStatus(page, "conflict");
  expect(store.document).toBe(theirs);
  await shoot(page, `conflict-${locale}`);
  await page.getByTestId("conflict-later").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByTestId("editor-banner-action").click();
  await page.getByTestId("conflict-keep-mine").click();
  await expectStatus(page, "saved");
  expect(store.versions[0]).toMatchObject({ kind: "manual", document: theirs });
  expect(store.document).not.toEqual(theirs);
  const mine = await cutLine(page, PIECE);

  // Now the other tab is the old one; it takes the newer drawing.
  await expect.poll(() => cutLine(other, PIECE)).not.toBe(mine);
  await nudgeNode(other, PIECE);
  // Leaving meets the conflict first; once it is settled nothing is left to ask.
  await other.getByTestId("editor-leave").click();
  await other.getByTestId("conflict-open-other").click();
  await expectStatus(other, "saved");
  await expect(other.getByRole("dialog")).toHaveCount(0);
  await expect(other.getByTestId("editor-versions")).toContainText("2");
  await expect.poll(() => cutLine(other, PIECE)).toBe(mine);
});

test("tries again when a save fails and asks before leaving without it", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  const store = createEditorStore();
  await openEditor(page, locale, store);
  store.isOffline = true;
  await nudgeNode(page, PIECE);
  await expectStatus(page, "offline");
  await expect(page.getByTestId("editor-banner")).toContainText(t.patternEditor.save.retryText);
  await shoot(page, `offline-${locale}`);
  // The file needs no server.
  const download = page.waitForEvent("download");
  await page.getByTestId("editor-banner-download").click();
  expect((await download).suggestedFilename()).toBe("Summer-dress-v1.tafsila.json");
  await page.getByTestId("editor-leave").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(t.patternEditor.leave.text);
  await shoot(page, `leave-${locale}`);
  await page.getByTestId("leave-stay").click();
  await expect(dialog).toHaveCount(0);

  let asked = 0;
  page.on("dialog", (native) => {
    asked += 1;
    void native.dismiss();
  });
  await page.reload({ timeout: 2_000 }).catch(() => undefined);
  expect(asked).toBe(1);

  store.isOffline = false;
  await page.getByTestId("editor-banner-action").click();
  await expectStatus(page, "saved");
  expect(store.revision).toBe(2);
  await expect(page.getByTestId("editor-banner")).toHaveCount(0);
});

test("says so when the versions cannot be read, and reads them again", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  const store = createEditorStore();
  store.isListBroken = true;
  await openEditor(page, locale, store);
  await page.getByTestId("editor-versions").click();
  const error = page.getByTestId("versions-error");
  await expect(error).toBeVisible({ timeout: 30_000 });
  store.isListBroken = false;
  await error.getByRole("button", { name: t.patternEditor.versions.retry }).click();
  await expect(page.getByTestId("document-version")).toHaveCount(1);
  await expect(page.getByTestId("current-drawing")).toBeVisible();
});

test("shows an error and tries again when the drawing cannot be opened", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  const store = createEditorStore();
  await openEditor(page, locale, store);
  await page.route("**/api/pattern-documents*", (route) => route.fulfill({ status: 500, json: {} }), {
    times: 3,
  });
  await page.reload();
  const again = page.getByRole("button", { name: t.errors.retry });
  await expect(again).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("editor-canvas")).toHaveCount(0);
  await expect(async () => {
    if (await again.isVisible()) await again.click();
    await expect(page.getByTestId("editor-canvas")).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
});
