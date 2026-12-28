/** Prototype checks of the pattern editor (spike #541): node edit, seam allowance, undo, keyboard, calibrated photo, PDF. */
import { expect, test, type Page } from "@playwright/test";
import { cornersOf, KNOWN_LINE, PHOTO, REFERENCES } from "../src/features/pattern-editor/sample-photo";
import { localeOf } from "./support/viewer";

/**
 * Opens the prototype and waits for the first cut line.
 *
 * @param page - The browser page.
 * @param locale - The language of the page.
 */
async function open(page: Page, locale: string): Promise<void> {
  await page.goto(`/${locale}/dev/pattern-editor`);
  await expect(page.getByTestId("cut-line")).toHaveAttribute("d", /^M/, { timeout: 30_000 });
}
const d = (page: Page, id: string): Promise<string | null> => page.getByTestId(id).getAttribute("d");

test("dragging a point moves the stitch line and the cut line; undo and redo restore them", async ({
  page,
}, info) => {
  await open(page, localeOf(info));
  const before = [await d(page, "stitch-line"), await d(page, "cut-line")];
  const box = (await page.getByTestId("node-n2").boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 20, at.y + 12, { steps: 5 });
  // Still held: the cut line already follows.
  await expect.poll(() => d(page, "cut-line")).not.toBe(before[1]);
  await page.mouse.up();
  const after = await d(page, "stitch-line");
  expect(after).not.toBe(before[0]);
  await expect(page.getByTestId("undo")).toBeEnabled();
  await page.getByTestId("undo").click();
  await expect.poll(() => d(page, "stitch-line")).toBe(before[0]);
  await expect.poll(() => d(page, "cut-line")).toBe(before[1]);
  await expect(page.getByTestId("undo")).toBeDisabled();
  await page.getByTestId("redo").click();
  await expect.poll(() => d(page, "stitch-line")).toBe(after);
});

test("arrow keys move a point 1 mm, and a wider allowance moves the cut line only", async ({
  page,
}, info) => {
  await open(page, localeOf(info));
  await page.getByTestId("node-n2").focus();
  const x = Number(await page.getByTestId("node-x").inputValue());
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("node-x")).toHaveValue((x + 0.1).toFixed(1));
  const stitch = await d(page, "stitch-line");
  const cut = await d(page, "cut-line");
  await page.locator('[data-testid^="allowance-"]').first().fill("4");
  await expect.poll(() => d(page, "cut-line")).not.toBe(cut);
  expect(await d(page, "stitch-line")).toBe(stitch);
});

test("a calibrated photo measures a known 40 cm line within 2 mm", async ({ page }, info) => {
  await open(page, localeOf(info));
  await page.getByTestId("tool-calibrate").click();
  await page.getByTestId("sample-photo").click();
  const svg = page.getByTestId("calibrator");
  const box = (await svg.boundingBox())!;
  const k = Math.min(box.width / PHOTO.width, box.height / PHOTO.height);
  const [left, top] = [
    box.x + (box.width - PHOTO.width * k) / 2,
    box.y + (box.height - PHOTO.height * k) / 2,
  ];
  for (const [i, c] of cornersOf("marks").entries()) {
    const corner = (await page.getByTestId(`corner-${i}`).boundingBox())!;
    await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
    await page.mouse.down();
    await page.mouse.move(left + c.x * k, top + c.y * k, { steps: 3 });
    await page.mouse.up();
  }
  await page.getByTestId("fix-scale").click();
  const canvas = page.getByTestId("editor-canvas");
  await expect(canvas).not.toHaveAttribute("data-zoom", "1.0000");
  // The canvas fits itself again when the panel changes height; read its place only once it has settled.
  let last = "";
  await expect
    .poll(
      async () => {
        const now = JSON.stringify([
          await canvas.boundingBox(),
          await canvas.getAttribute("data-zoom"),
          await canvas.getAttribute("data-ty"),
        ]);
        const same = now === last;
        last = now;
        return same;
      },
      { intervals: [200] },
    )
    .toBe(true);
  const area = (await canvas.boundingBox())!;
  const [zoom, tx, ty] = await Promise.all(
    ["zoom", "tx", "ty"].map(async (n) => Number(await canvas.getAttribute(`data-${n}`))),
  );
  // Canvas mm start at the first mark.
  for (const p of KNOWN_LINE)
    await page.mouse.click(
      area.x + tx! + (p.x - REFERENCES.marks.x) * zoom!,
      area.y + ty! + (p.y - REFERENCES.marks.y) * zoom!,
    );
  if (process.env.SPIKE_SHOTS) const mm = Number(await page.locator("[data-mm]").getAttribute("data-mm"));
  expect(Math.abs(mm - 400)).toBeLessThan(2);
  await info.attach("measured mm", { body: String(mm) });
  if (process.env.SPIKE_SHOTS)
    await page.screenshot({ path: `${process.env.SPIKE_SHOTS}/measure-${info.project.name}.png` });
});

test("the edited pattern exports through the unchanged PDF builder", async ({ page }, info) => {
  await open(page, localeOf(info));
  if (process.env.SPIKE_SHOTS) {
    await page.getByTestId("node-n2").focus();
    await page.screenshot({ path: `${process.env.SPIKE_SHOTS}/draw-${info.project.name}.png` });
  }
  const download = page.waitForEvent("download");
  await page.getByTestId("export").click();
  expect((await download).suggestedFilename()).toBe("pattern.pdf");
});
