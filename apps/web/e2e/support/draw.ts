/** Helpers of the drawing tools e2e (issue #552): a drawing with one square, and places on its canvas in mm. */
import { expect, type Locator, type Page } from "@playwright/test";
import { squareDocument } from "@tafsila/test-fixtures";
import { createDrawingStore, type DocumentStore } from "./document-store";
import { answerEditor, openEditorAt, type ScreenPoint } from "./editor";
import { readView } from "./viewer";

/** Wide enough to draw beside the square, which is 200 by 300 mm. */
const ZOOM_OUTS = 3;

/**
 * Opens the editor on a drawing with one square, a little smaller than fitted so there is room beside it.
 *
 * @param page - The page.
 * @param locale - Language of the route.
 * @param store - The stored drawing; a test that opens it twice passes its own.
 * @returns The canvas.
 */
export async function openSquare(
  page: Page,
  locale: string,
  store: DocumentStore = createDrawingStore({ ...squareDocument }),
): Promise<Locator> {
  await answerEditor(page, store);
  const canvas = await openEditorAt(page, `/${locale}/dev/workshop/pattern-editor/drawing`);
  await canvas.focus();
  for (let i = 0; i < ZOOM_OUTS; i += 1) await page.keyboard.press("-");
  return canvas;
}

/**
 * Turns a place of the drawing into a place on screen.
 *
 * @param canvas - The canvas.
 * @param x - Across, in mm.
 * @param y - Down, in mm.
 * @returns The place in pixels of the page.
 */
export async function onScreen(canvas: Locator, x: number, y: number): Promise<ScreenPoint> {
  const [box, view] = [(await canvas.boundingBox())!, await readView(canvas)];
  return { x: box.x + view.tx + x * view.zoom, y: box.y + view.ty + y * view.zoom };
}

/**
 * Clicks a place of the drawing. Two clicks at once would be a double click, so the pointer moves in between.
 *
 * @param canvas - The canvas.
 * @param x - Across, in mm.
 * @param y - Down, in mm.
 */
export async function clickAt(canvas: Locator, x: number, y: number): Promise<void> {
  const at = await onScreen(canvas, x, y);
  await canvas.page().mouse.move(at.x, at.y, { steps: 2 });
  await canvas.page().mouse.click(at.x, at.y);
}

/**
 * Drags from one place of the drawing to another.
 *
 * @param canvas - The canvas.
 * @param from - Where the button goes down, in mm.
 * @param to - Where it goes up, in mm.
 */
export async function dragAt(
  canvas: Locator,
  from: readonly [number, number],
  to: readonly [number, number],
): Promise<void> {
  const { mouse } = canvas.page();
  const [start, end] = [await onScreen(canvas, ...from), await onScreen(canvas, ...to)];
  await mouse.move(start.x, start.y);
  await mouse.down();
  await mouse.move(end.x, end.y, { steps: 6 });
  await mouse.up();
}

/**
 * Waits for a number of pieces on the canvas.
 *
 * @param page - The page.
 * @param count - How many.
 */
export async function expectPieces(page: Page, count: number): Promise<void> {
  await expect(page.locator("g[data-piece-id]")).toHaveCount(count);
}
