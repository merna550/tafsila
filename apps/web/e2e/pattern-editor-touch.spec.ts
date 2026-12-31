import { expect, test } from "@playwright/test";
import { expectPieces, onScreen, openSquare } from "./support/draw";
import { cutLine, editNodesOf, middleOf, openEditor } from "./support/editor";
import { dragFinger, spreadFingers } from "./support/touch";
import { readView } from "./support/viewer";

/** Issue #550: real touch on a tablet. Two fingers zoom, one finger on a node drags it, one finger elsewhere pans. */
test("pinches, pans and drags a node by touch", async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  const canvas = await openEditor(page, "ar");
  const piece = "bodice-front";
  const nodes = await editNodesOf(page, piece);
  const before = await cutLine(page, piece);

  // The finger lands 12 px beside the small sign and still takes the node.
  const node = await middleOf(nodes.nth(2));
  await dragFinger(client, { x: node.x + 12, y: node.y }, { x: 48, y: 30 });
  await expect.poll(() => cutLine(page, piece)).not.toBe(before);
  await expect(page.getByTestId("editor-edited")).toBeVisible();

  const fitted = await readView(canvas);
  await spreadFingers(client, await middleOf(canvas));
  await expect.poll(async () => (await readView(canvas)).zoom).toBeGreaterThan(fitted.zoom * 1.5);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

/** Issue #552: a finger draws a rectangle and a polygon; buttons take the place of the keys. */
test("draws by touch", async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  const canvas = await openSquare(page, "ar");
  await page.getByTestId("tool-rectangle").tap();
  const from = await onScreen(canvas, 260, 10);
  await dragFinger(client, from, { x: 60, y: 60 });
  await expectPieces(page, 2);
  await page.getByTestId("tool-polygon").tap();
  for (const [x, y] of [
    [260, 160],
    [360, 160],
    [360, 260],
  ] as const) {
    const at = await onScreen(canvas, x, y);
    await page.touchscreen.tap(at.x, at.y);
  }
  // Two fingers zoom in the middle of a shape and set no point.
  await spreadFingers(client, await middleOf(canvas));
  await expect(page.getByTestId("sketch-points").locator("rect")).toHaveCount(3);
  await page.getByTestId("draw-finish").tap();
  await expectPieces(page, 3);
});
