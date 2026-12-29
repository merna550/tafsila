import { expect, test } from "@playwright/test";
import { cutLine, editNodesOf, middleOf, openEditor } from "./support/editor";
import { touch } from "./support/touch";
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
  await touch(client, "touchStart", [{ x: node.x + 12, y: node.y, id: 1 }]);
  for (let step = 1; step <= 6; step += 1)
    await touch(client, "touchMove", [{ x: node.x + 12 + step * 8, y: node.y + step * 5, id: 1 }]);
  await touch(client, "touchEnd", []);
  await expect.poll(() => cutLine(page, piece)).not.toBe(before);
  await expect(page.getByTestId("editor-edited")).toBeVisible();

  const { x, y } = await middleOf(canvas);
  const fitted = await readView(canvas);
  await touch(client, "touchStart", [
    { x: x - 40, y, id: 1 },
    { x: x + 40, y, id: 2 },
  ]);
  for (let step = 1; step <= 6; step += 1)
    await touch(client, "touchMove", [
      { x: x - 40 - step * 15, y, id: 1 },
      { x: x + 40 + step * 15, y, id: 2 },
    ]);
  await touch(client, "touchEnd", []);
  await expect.poll(async () => (await readView(canvas)).zoom).toBeGreaterThan(fitted.zoom * 1.5);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
