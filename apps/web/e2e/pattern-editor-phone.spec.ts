import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectPieces, onScreen, openSquare } from "./support/draw";
import { projectLocale } from "./support/app";
import { createEditorStore, cutLine, expectStatus, middleOf, openEditor } from "./support/editor";
import { shoot } from "./support/shoot";
import { dragFinger, spreadFingers } from "./support/touch";
import { readView } from "./support/viewer";

/** Issue #550: the editor at 390 px, with real touch: the board `EditorMobile`. */
const PIECE = "bodice-front";

/**
 * Picks a piece in the sheet and turns the node tool on.
 *
 * @param page - The page.
 * @param pieceId - The piece.
 * @returns Its nodes.
 */
async function pickNodesOf(page: Page, pieceId: string): Promise<Locator> {
  await page.getByTestId("tool-layers").tap();
  await page.getByTestId(`piece-${pieceId}`).tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByTestId("tool-nodes").tap();
  const nodes = page.locator("[data-node-id]");
  await expect(nodes.first()).toBeVisible();
  return nodes;
}

test("drags a node with one finger, zooms with two, and saves", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  const client = await page.context().newCDPSession(page);
  const store = createEditorStore();
  const canvas = await openEditor(page, locale, store);
  await expectStatus(page, "saved");
  await shoot(page, `phone-${locale}`);
  const before = await cutLine(page, PIECE);
  const nodes = await pickNodesOf(page, PIECE);
  await expect(page.getByTestId("tool-nodes")).toHaveAttribute("aria-pressed", "true");
  const place = await middleOf(nodes.nth(2));

  // One finger beside every node moves nothing: neither the drawing nor the view.
  const still = await readView(canvas);
  const box = (await canvas.boundingBox())!;
  await dragFinger(client, { x: box.x + 200, y: box.y + 8 }, { x: 60, y: 0 });
  expect(await readView(canvas)).toEqual(still);

  await dragFinger(client, place, { x: -40, y: 30 });
  await expect.poll(() => cutLine(page, PIECE)).not.toBe(before);
  await expect(page.getByTestId("editor-lengths").locator("text")).toHaveCount(2);
  await expectStatus(page, "saved");
  expect(store.revision).toBe(2);
  await shoot(page, `phone-node-${locale}`);

  const fitted = await readView(canvas);
  await spreadFingers(client, await middleOf(canvas));
  await expect.poll(async () => (await readView(canvas)).zoom).toBeGreaterThan(fitted.zoom * 1.5);
  const zoomed = await readView(canvas);
  await page.getByTestId("editor-zoom-in").tap();
  await expect.poll(async () => (await readView(canvas)).zoom).toBeGreaterThan(zoomed.zoom);

  await page.getByTestId("editor-undo").tap();
  await expect.poll(() => cutLine(page, PIECE)).toBe(before);
  await page.getByTestId("editor-redo").tap();
  await expect.poll(() => cutLine(page, PIECE)).not.toBe(before);

  // It says that it is disabled, so Playwright would wait for it; a finger does not.
  const measure = await middleOf(page.getByTestId("tool-measure"));
  await page.touchscreen.tap(measure.x, measure.y);
  const soon = t.patternEditor.soon.replace("{name}", t.patternEditor.tools.measure);
  await expect(page.getByText(soon).first()).toBeVisible();
});

test("has targets of 48 px in the toolbar and nothing wider than the screen", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  await openEditor(page, locale);
  const tools = page.getByTestId("phone-toolbar").getByRole("button");
  await expect(tools).toHaveCount(6);
  for (const button of [...(await tools.all()), page.getByTestId("editor-zoom-in")]) {
    const { width, height } = (await button.boundingBox())!;
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(48);
  }
  for (const width of [360, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("reaches the other actions and the numbers through More", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  await openEditor(page, locale);
  await pickNodesOf(page, PIECE);
  await page.getByTestId("tool-more").tap();
  await shoot(page, `phone-more-${locale}`);
  const grid = page.getByTestId("more-grid");
  await expect(grid).toHaveAttribute("aria-checked", "true");
  await grid.tap();
  await expect(grid).toHaveAttribute("aria-checked", "false");
  await expect(page.getByTestId("editor-grid")).toHaveCount(0);
  await page.getByTestId("more-properties").tap();
  await expect(page.getByTestId("editor-properties")).toBeVisible();
  await expect(page.getByTestId("more-properties")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByTestId("tool-more").tap();
  await page.getByTestId("more-export").tap();
  await expect(page.getByTestId("export-start")).toBeVisible();
});

test("keeps, restores and deletes versions in a sheet from the bottom", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  const store = createEditorStore();
  await openEditor(page, locale, store);
  await page.getByTestId("tool-more").tap();
  await page.getByTestId("more-versions").tap();
  const rows = page.getByTestId("document-version");
  await expect(rows).toHaveCount(1);
  await page.getByTestId("keep-document-version").tap();
  await expect(rows).toHaveCount(2);
  await shoot(page, `phone-versions-${locale}`);
  const sheet = (await page.getByRole("dialog").boundingBox())!;
  expect(sheet.y + sheet.height).toBeCloseTo(844, 0);
  expect(sheet.width).toBe(390);
  await rows.last().getByTestId("restore-document-version").tap();
  await expect(rows).toHaveCount(3);
  await rows.first().getByTestId("delete-document-version").tap();
  await expect(rows).toHaveCount(3);
  await page.getByTestId("confirm-delete-version").tap();
  await expect(rows).toHaveCount(2);
});

test("asks about a conflict, and says above the drawing that saving failed", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  const store = createEditorStore();
  const canvas = await openEditor(page, locale, store);
  const nodes = await pickNodesOf(page, PIECE);
  store.isOffline = true;
  await nodes.nth(2).focus();
  await page.keyboard.press("Shift+ArrowUp");
  await expectStatus(page, "offline");
  const banner = page.getByTestId("editor-banner");
  await expect(banner).toContainText(t.patternEditor.save.retryText);
  const [line, board] = [(await banner.boundingBox())!, (await canvas.boundingBox())!];
  expect(line.y + line.height).toBeLessThanOrEqual(board.y);
  await shoot(page, `phone-offline-${locale}`);

  // Another page saves meanwhile; the next try meets the conflict.
  store.isOffline = false;
  store.revision += 1;
  store.document = { ...store.document!, title: "Newer" };
  await page.getByTestId("editor-banner-action").tap();
  await expectStatus(page, "conflict");
  await expect(page.getByTestId("conflict-keep-mine")).toBeVisible();
  await shoot(page, `phone-conflict-${locale}`);
  await page.getByTestId("conflict-keep-mine").tap();
  await expectStatus(page, "saved");
  expect(store.versions[0]).toMatchObject({ kind: "manual", document: { title: "Newer" } });
  await expect(banner).toHaveCount(0);
});

/** Issue #552: the drawing tools are in the sheet of the "Draw" button. */
test("draws on a phone", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  const canvas = await openSquare(page, locale);
  await page.getByTestId("tool-draw").tap();
  await shoot(page, `phone-draw-sheet-${locale}`);
  await page.getByTestId("tool-polygon").tap();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (const [x, y] of [
    [20, 330],
    [150, 330],
    [150, 420],
  ] as const) {
    const at = await onScreen(canvas, x, y);
    await page.touchscreen.tap(at.x, at.y);
  }
  await expect(page.getByTestId("sketch-points").locator("rect")).toHaveCount(3);
  await page.getByTestId("draw-back").tap();
  await expect(page.getByTestId("sketch-points").locator("rect")).toHaveCount(2);
  const at = await onScreen(canvas, 150, 420);
  await page.touchscreen.tap(at.x, at.y);
  await shoot(page, `phone-draw-${locale}`);
  for (const button of await page.getByTestId("draw-bar").getByRole("button").all())
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByTestId("draw-finish").tap();
  await expectPieces(page, 2);
});
