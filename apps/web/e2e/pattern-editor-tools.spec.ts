import { expect, test } from "@playwright/test";
import { squareDocument } from "@tafsila/test-fixtures";
import { projectLocale } from "./support/app";
import { createDrawingStore } from "./support/document-store";
import { clickAt, dragAt, expectPieces, onScreen, openSquare } from "./support/draw";
import { expectStatus } from "./support/editor";
import { shoot } from "./support/shoot";

/** Issue #552: drawing tools, guides and layers (FR-EDIT-03, FR-EDIT-06). */
const NEW_PIECE = "g[data-piece-id]:not([data-piece-id='square'])";

/** A piece with one curved point is drawn, closed on its first point, undone, made again and exported. */
test("draws a piece with a curve, undoes it, makes it again and exports it", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  const canvas = await openSquare(page, locale);
  await page.keyboard.press("p");
  await expect(page.getByTestId("draw-bar")).toBeVisible();
  await clickAt(canvas, 260, 20);
  await clickAt(canvas, 380, 20);
  await dragAt(canvas, [420, 130], [400, 190]);
  await clickAt(canvas, 260, 240);
  await expect(page.getByTestId("sketch-points").locator("rect")).toHaveCount(3);
  await expect(page.getByTestId("sketch-points").locator("circle")).toHaveCount(1);
  const near = await onScreen(canvas, 320, 200);
  await page.mouse.move(near.x, near.y);
  await expect(page.getByTestId("sketch-badge")).toBeVisible();
  await shoot(page, `draw-${locale}`);
  await clickAt(canvas, 260, 20);
  await expectPieces(page, 2);
  const piece = page.locator(NEW_PIECE);
  await expect(piece).toHaveAttribute("data-selected", "true");
  await expect(piece.locator('[data-line="stitch"]')).toHaveAttribute("d", /C/);
  // The worker gives it a cut line, so it has a seam allowance.
  await expect(piece.locator('[data-line="cut"]')).toHaveCount(1);
  await page.keyboard.press("Control+z");
  await expectPieces(page, 1);
  await page.keyboard.press("Control+Shift+z");
  await expectPieces(page, 2);

  await page.getByTestId("editor-export").click();
  const download = page.waitForEvent("download");
  await page.getByTestId("export-start").click();
  const confirm = page.getByTestId("export-anyway");
  await expect(confirm.or(page.getByTestId("export-done"))).toBeVisible({ timeout: 20_000 });
  if (await confirm.isVisible()) await confirm.click();
  expect((await download).suggestedFilename()).toMatch(/A4\.pdf$/);
});

/** A rectangle by dragging, a circle by two clicks, a curve with a double click. */
test("draws shapes, and lines of their own", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  const canvas = await openSquare(page, locale);
  await page.getByTestId("tool-rectangle").click();
  await dragAt(canvas, [260, 10], [360, 110]);
  await expectPieces(page, 2);
  await page.getByTestId("tool-circle").click();
  await clickAt(canvas, 330, 210);
  await clickAt(canvas, 380, 210);
  await expectPieces(page, 3);
  await page.keyboard.press("b");
  await clickAt(canvas, -90, 40);
  await clickAt(canvas, -40, 120);
  const end = await onScreen(canvas, -90, 220);
  await page.mouse.move(end.x, end.y, { steps: 2 });
  await page.mouse.dblclick(end.x, end.y);
  await expect(page.locator("[data-line-id]")).toHaveCount(1);
  await expect(page.getByTestId("sketch-points").locator("rect, circle")).toHaveCount(0);
  // Escape puts the tool away, and Delete removes the line that is still chosen.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("draw-bar")).toHaveCount(0);
  await page.keyboard.press("Delete");
  await expect(page.locator("[data-line-id]")).toHaveCount(0);
});

/** The keyboard alone: exact lengths and angles in the panel, and the cross on the canvas. */
test("draws with numbers and with keys", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  const canvas = await openSquare(page, locale);
  await page.keyboard.press("p");
  await page.getByTestId("next-x").fill(locale === "ar" ? "٣٠" : "30");
  await page.getByTestId("next-y").fill("0");
  await page.keyboard.press("Enter");
  const length = page.getByTestId("next-length");
  await expect(length).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("next-point")).toContainText(t.patternEditor.draw.needsNumber);
  for (const angle of ["0", "90"]) {
    await length.fill("12.5");
    await page.getByTestId("next-angle").fill(angle);
    await page.keyboard.press("Enter");
    await expect(length).toHaveValue("");
  }
  await canvas.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("sketch-points").locator("rect")).toHaveCount(4);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("sketch-points").locator("rect")).toHaveCount(3);
  await page.keyboard.press("Enter");
  await expectPieces(page, 2);
  // Two sides of exactly 12.5 cm; the size in the panel has the seam allowance too.
  const stitch = page.locator(NEW_PIECE).locator('[data-line="stitch"]');
  const size = await stitch.evaluate((path: SVGPathElement) => path.getBBox());
  expect(size.width).toBeCloseTo(125, 1);
  expect(size.height).toBeCloseTo(125, 1);
});

/** A guide is pulled out of each ruler; a point snaps where they cross; a double click asks for its place. */
test("pulls guides, snaps to their crossing and removes one", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  const canvas = await openSquare(page, locale);
  const guides = page.locator("[data-guide-id]");
  for (const [ruler, x, y] of [
    ["ruler-side", 300, 150],
    ["ruler-top", 100, 330],
  ] as const) {
    const [from, to] = [(await page.getByTestId(ruler).boundingBox())!, await onScreen(canvas, x, y)];
    await page.mouse.move(from.x + 10, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
  }
  await expect(guides).toHaveCount(2);
  await guides.first().locator("text").dblclick();
  const input = page.getByTestId("guide-input");
  await input.fill("30.5");
  await input.press("Enter");
  await expect(input).toHaveCount(0);
  await expect(guides.first()).toContainText("30.5");
  await page.keyboard.press("p");
  const crossing = await onScreen(canvas, 305, 330);
  await page.mouse.move(crossing.x + 4, crossing.y + 3, { steps: 3 });
  await expect(page.locator('[data-snap="intersection"]')).toBeVisible();
  await shoot(page, `guides-${locale}`);
  await page.keyboard.press("v");
  // Back over its ruler it goes away.
  await dragAt(canvas, [305, 200], [-1000, 200]);
  await expect(guides).toHaveCount(1);
});

/** Locked and hidden layers. */
test("locks and hides a layer, and draws on a new one", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  const canvas = await openSquare(page, locale);
  const square = page.locator("[data-piece-id='square']");
  await page.getByRole("tab", { name: t.patternEditor.pieces.layers }).click();
  const { layerId } = squareDocument.pieces[0]!;
  await page.getByTestId(`layer-${layerId}-lock`).click();
  const at = await square.getAttribute("transform");
  await dragAt(canvas, [100, 150], [180, 150]);
  await expect(page.getByText(t.patternEditor.notices.locked).first()).toBeVisible();
  await expect(square).toHaveAttribute("transform", at!);
  await page.getByRole("button", { name: t.patternEditor.layers.new }).click();
  await page.getByRole("menuitem", { name: t.patternEditor.layers.newPieces }).click();
  await page.getByTestId("tool-rectangle").click();
  await dragAt(canvas, [260, 10], [360, 110]);
  await expectPieces(page, 2);
  await page.getByTestId(`layer-${layerId}-eye`).click();
  await expect(square).toHaveCount(0);
  await expectPieces(page, 1);
  await shoot(page, `layers-${locale}`);
  await page.getByTestId("line-cut-eye").click();
  await expect(page.locator('[data-line="cut"]')).toHaveCount(0);

  await page.getByTestId("editor-export").click();
  await expect(page.getByTestId("export-notes")).toContainText(squareDocument.pieces[0]!.name[locale]);
  await page.getByRole("checkbox", { name: t.patternExport.notes.leaveOut }).click();
  await expect(page.getByTestId("export-start")).toBeEnabled();
  await shoot(page, `export-notes-${locale}`);
});

/** Turning, naming, an internal line, and all of it again after a reload. */
test("turns and names a piece, draws a line on it, and keeps everything", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  const store = createDrawingStore({ ...squareDocument });
  const canvas = await openSquare(page, locale, store);
  await page.getByTestId("piece-square").click();
  await page.getByTestId("tool-rotate").click();
  await page.keyboard.down("Shift");
  await dragAt(canvas, [180, 150], [160, 200]);
  await page.keyboard.up("Shift");
  const square = page.locator("[data-piece-id='square']");
  await expect(square).toHaveAttribute("transform", /rotate\((15|30|45)\)/);
  await page.getByTestId("piece-angle").fill("90");
  await page.keyboard.press("Enter");
  await expect(square).toHaveAttribute("transform", /rotate\(90\)/);
  await page.getByTestId("piece-name").fill("Pocket");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("piece-square")).toContainText("Pocket");
  await canvas.focus();
  await page.keyboard.press("l");
  await clickAt(canvas, 60, 150);
  await clickAt(canvas, 140, 150);
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-line-id]")).toHaveCount(1);
  await expectStatus(page, "saved");
  expect(store.document!.lines[0]).toMatchObject({ pieceId: "square" });
  await page.getByTestId("editor-export").click();
  await expect(page.getByTestId("export-notes")).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-line-id]")).toHaveCount(1, { timeout: 30_000 });
  await expect(square).toHaveAttribute("transform", /rotate\(90\)/);
});
