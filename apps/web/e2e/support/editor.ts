/** Helpers of the pattern editor e2e (issue #550): the API answers of one saved dress, and the places of nodes on screen. */
import { expect, type Locator, type Page } from "@playwright/test";
import { answerDocuments, createDocumentStore, type DocumentStore } from "./document-store";
import { rectanglePattern, seedDress, sizeM } from "@tafsila/test-fixtures";

/** Ids the dev page of the editor asks for. */
const DESIGN_ID = "00000000-0000-4000-8000-0000000000d2";
const VERSION_ID = "00000000-0000-4000-8000-0000000000e2";
const NOW = "2026-12-01T10:00:00.000Z";
/** Title of the design; the exported file is named after it. */
export const EDITOR_TITLE = "Summer dress";

/** The version the mock answers with. */
const VERSION = {
  id: VERSION_ID,
  designId: DESIGN_ID,
  versionNo: 1,
  spec: seedDress,
  measurementSetId: null,
  measurements: sizeM,
  sizeLabel: "M",
  easeProfile: "regular",
  options: { fabricWidthMm: 1400 },
  engineVersion: "0.16.0",
  validationStatus: "pass",
  inputHash: "fnv1a64:31a4c82202f88eb1",
  createdBy: "user",
  createdAt: NOW,
};

/** The design the mock answers with. */
const DESIGN = {
  id: DESIGN_ID,
  category: "dress",
  title: EDITOR_TITLE,
  currentVersionId: VERSION_ID,
  createdAt: NOW,
  updatedAt: NOW,
};

/**
 * The stored drawing of the saved dress.
 *
 * @returns An empty store: the editor makes the drawing.
 */
export function createEditorStore(): DocumentStore {
  return createDocumentStore(VERSION_ID, EDITOR_TITLE);
}

/** A place on screen. */
export interface ScreenPoint {
  /** Across. */
  readonly x: number;
  /** Down. */
  readonly y: number;
}

/**
 * Opens the editor on the saved dress and waits until it is drawn and fitted.
 *
 * @param page - The page.
 * @param locale - Language of the route.
 * @param store - The stored drawing; tests that look at it or share it between two pages pass their own.
 * @returns The canvas.
 */
export async function openEditor(
  page: Page,
  locale: string,
  store: DocumentStore = createEditorStore(),
): Promise<Locator> {
  await answerEditor(page, store);
  return openEditorAt(page, `/${locale}/dev/workshop/pattern-editor`);
}

/**
 * Answers the API calls of the editor.
 *
 * @param page - The page.
 * @param store - The stored drawing.
 */
export async function answerEditor(page: Page, store: DocumentStore): Promise<void> {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith("/api/pattern-documents")) return answerDocuments(store, route);
    if (path.includes("/versions/"))
      return route.fulfill({ json: { version: VERSION, pattern: rectanglePattern, engineChanged: false } });
    if (path.includes("/designs/"))
      return route.fulfill({ json: { design: DESIGN, currentVersion: VERSION } });
    return route.fulfill({ json: { items: [], total: 0, limit: 20, offset: 0 } });
  });
}

/**
 * Opens a page with the editor and waits until the drawing is fitted.
 *
 * @param page - The page.
 * @param path - Its address.
 * @returns The canvas.
 */
export async function openEditorAt(page: Page, path: string): Promise<Locator> {
  await page.goto(path);
  const canvas = page.getByTestId("editor-canvas");
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  await expect(canvas).not.toHaveAttribute("data-zoom", "1.0000");
  return canvas;
}

/**
 * The middle of an element on screen.
 *
 * @param target - The element.
 * @returns Its middle.
 */
export async function middleOf(target: Locator): Promise<ScreenPoint> {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Path data of the cut line of a piece.
 *
 * @param page - The page.
 * @param pieceId - The piece.
 * @returns The path.
 */
export function cutLine(page: Page, pieceId: string): Promise<string | null> {
  return page.locator(`[data-piece-id="${pieceId}"] path[data-line="cut"]`).getAttribute("d");
}

/**
 * Shows one piece large and turns the node tool on.
 *
 * @param page - The page.
 * @param pieceId - The piece.
 * @returns Its nodes on the canvas.
 */
export async function editNodesOf(page: Page, pieceId: string): Promise<Locator> {
  await page.getByTestId(`piece-${pieceId}`).dblclick();
  await page.getByTestId("tool-nodes").click();
  const nodes = page.locator("[data-node-id]");
  await expect(nodes.first()).toBeVisible();
  return nodes;
}

/**
 * Drags a node on the canvas.
 *
 * @param page - The page.
 * @param node - The node.
 * @param by - How far, in pixels.
 */
export async function dragNode(page: Page, node: Locator, by: ScreenPoint): Promise<void> {
  const { x, y } = await middleOf(node);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + by.x, y + by.y, { steps: 30 });
  await page.mouse.up();
}

/**
 * Waits for a status of saving.
 *
 * @param page - The page.
 * @param status - The status.
 */
export async function expectStatus(page: Page, status: string): Promise<void> {
  await expect(page.getByTestId("editor-save-status")).toHaveAttribute("data-status", status, {
    timeout: 15_000,
  });
}

/**
 * Moves the first node of a piece 10 mm with the keyboard.
 *
 * @param page - The page.
 * @param pieceId - The piece.
 */
export async function nudgeNode(page: Page, pieceId: string): Promise<void> {
  const nodes = await editNodesOf(page, pieceId);
  await nodes.nth(2).focus();
  await page.keyboard.press("Shift+ArrowUp");
}
