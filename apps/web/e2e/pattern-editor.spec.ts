import { expect, test, type Page } from "@playwright/test";
import { projectLocale } from "./support/app";
import { cutLine, dragNode, editNodesOf, expectStatus, middleOf, openEditor } from "./support/editor";
import { saveAndOpenVersion } from "./support/pattern";

/** Issue #550: the pattern editor. The dev page needs no sign-in; the API answers with one saved dress. */
const PIECE = "bodice-front";
/** Folder for the screenshots of the PR; the capture test runs only when it is set. */
const SHOT_DIR = process.env.SHOT_DIR;

/**
 * Records how long each frame takes from now on.
 *
 * @param page - The page.
 */
async function startFrameClock(page: Page): Promise<void> {
  await page.evaluate(() => {
    const frames: number[] = [];
    Object.assign(window, { editorFrames: frames });
    let last = performance.now();
    const tick = (now: number): void => {
      frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/**
 * The 95th percentile of the recorded frames.
 *
 * @param page - The page.
 * @returns The time in ms.
 */
function slowFrame(page: Page): Promise<number> {
  return page.evaluate(() => {
    const frames = (window as unknown as { editorFrames: number[] }).editorFrames.toSorted((a, b) => a - b);
    return frames[Math.floor(frames.length * 0.95)] ?? 0;
  });
}

/** FR-EDIT-01, FR-EDIT-02: a node is dragged, the cut line follows, the edit is undone, made again and exported. */
test("drags a node, undoes, redoes and exports the edited pattern", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  await openEditor(page, locale);
  const before = await cutLine(page, PIECE);
  const nodes = await editNodesOf(page, PIECE);
  await expectStatus(page, "saved");

  // The plan measures a drag on a processor four times slower than this one; the target is 33 ms.
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await startFrameClock(page);
  await dragNode(page, nodes.nth(2), { x: 40, y: 30 });
  // Recorded, not checked: a shared machine is too uneven for a limit that means something.
  testInfo.annotations.push({ type: "p95 frame of a drag (ms)", description: String(await slowFrame(page)) });

  await client.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await expect.poll(() => cutLine(page, PIECE)).not.toBe(before);
  const edited = await cutLine(page, PIECE);
  await expect(page.getByTestId("editor-edited")).toBeVisible();
  await expect(page.getByText(t.patternEditor.firstEdit.title).first()).toBeVisible();

  await page.getByTestId("editor-undo").click();
  await expect.poll(() => cutLine(page, PIECE)).toBe(before);
  await expect(page.getByTestId("editor-edited")).toHaveCount(0);
  await page.getByTestId("editor-redo").click();
  await expect.poll(() => cutLine(page, PIECE)).toBe(edited);

  await page.getByTestId("editor-export").click();
  const download = page.waitForEvent("download");
  await page.getByTestId("export-start").click();
  // A moved node can make seams of different lengths: the dialog says so and exports after a second press.
  const confirm = page.getByTestId("export-anyway");
  await expect(confirm.or(page.getByTestId("export-done"))).toBeVisible({ timeout: 20_000 });
  if (await confirm.isVisible()) await confirm.click();
  const name = (await download).suggestedFilename();
  expect(name).toMatch(/-v1-A4\.pdf$/);
  expect(name).toContain(locale === "ar" ? "معدّل" : "edited");
});

/** FR-EDIT-02: the node tool works with the keyboard alone. */
test("edits a node with the keyboard and types its place", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  await openEditor(page, locale);
  const nodes = await editNodesOf(page, PIECE);
  const start = await cutLine(page, PIECE);
  await nodes.nth(1).focus();
  await expect(nodes.nth(1)).toHaveAttribute("aria-pressed", "true");
  const x = page.getByTestId("node-x");
  const from = Number(await x.inputValue());
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(x).toHaveValue((from + 1.1).toFixed(1));
  await expect.poll(() => cutLine(page, PIECE)).not.toBe(start);
  await page.keyboard.press("Control+z");
  await expect(x).toHaveValue((from + 1).toFixed(1));
  const count = await nodes.count();
  await nodes.nth(3).focus();
  await page.keyboard.press("Delete");
  await expect(nodes).toHaveCount(count - 1);
  await page.keyboard.press("Control+z");
  await expect(nodes).toHaveCount(count);
  await nodes.nth(1).focus();
  await x.fill(locale === "ar" ? "٣٠٫٥" : "30.5");
  await x.press("Enter");
  await expect(x).toHaveValue("30.5");
  await x.fill("abc");
  await x.press("Enter");
  await expect(x).toHaveAttribute("aria-invalid", "true");
});

/** FR-EDIT-03: a dragged node shows the snap sign; without snapping it does not. */
test("snaps a dragged node to another one and shows the sign", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  await openEditor(page, locale);
  const nodes = await editNodesOf(page, PIECE);
  const [from, to] = [await middleOf(nodes.nth(0)), await middleOf(nodes.nth(3))];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 20, from.y + 10, { steps: 4 });
  await page.mouse.move(to.x + 3, to.y + 2, { steps: 6 });
  await expect(page.locator('[data-snap="point"]')).toBeVisible();
  await expect(page.getByTestId("editor-lengths").locator("text")).toHaveCount(2);
  await page.mouse.up();
  await expect(page.locator("[data-snap]")).toHaveCount(0);
});

/** FR-EDIT-01: a piece moves on the board, and can be hidden; a move alone does not detach the design. */
test("moves a piece and hides it", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  await openEditor(page, locale);
  const piece = page.locator(`[data-piece-id="${PIECE}"]`);
  const at = await piece.getAttribute("transform");
  const middle = await middleOf(piece);
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x + 60, middle.y + 20, { steps: 5 });
  await page.mouse.up();
  await expect(piece).not.toHaveAttribute("transform", at!);
  await expect(page.getByTestId("editor-edited")).toHaveCount(0);
  await expect(page.getByTestId(`piece-${PIECE}`)).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId(`piece-${PIECE}`).locator("xpath=..").getByRole("button").nth(1).click();
  await expect(piece).toHaveCount(0);
});

/** Tools that are not built say so, and the look is kept. */
test("names the coming tools and keeps the look", async ({ page }, testInfo) => {
  const { locale, t } = projectLocale(testInfo);
  await openEditor(page, locale);
  const soon = page.getByRole("button", {
    name: t.patternEditor.soon.replace("{name}", t.patternEditor.tools.rotate),
  });
  await expect(soon).toHaveAttribute("aria-disabled", "true");
  await soon.focus();
  await expect(page.getByRole("tooltip")).toContainText(t.patternEditor.tools.rotate);
  await page.getByRole("button", { name: t.patternEditor.theme.light }).click();
  await page.reload();
  await expect(page.getByTestId("pattern-editor")).toHaveAttribute("data-editor-theme", "light");
});

/** Below 1024 px the editor only shows and exports. */
test("only shows the pattern on a narrow screen", async ({ page }, testInfo) => {
  const { locale } = projectLocale(testInfo);
  await page.setViewportSize({ width: 768, height: 1000 });
  await openEditor(page, locale);
  await expect(page.getByTestId("editor-view-only")).toBeVisible();
  await expect(page.getByTestId("tool-nodes")).toBeHidden();
  await expect(page.getByTestId("editor-export")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
});

/** The way in from a saved version, saving and coming back, with the real API. */
test("opens from a saved version, saves on the way out and opens the edited drawing again", async ({
  page,
}, testInfo) => {
  const env = projectLocale(testInfo);
  await saveAndOpenVersion(page, env, "skirt");
  const versionUrl = page.url();
  await page.getByTestId("open-editor").click();
  await expect(page.getByTestId("editor-canvas")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("g[data-piece-id]").first()).toBeAttached();

  // An edit is saved on the way out and is there again on the next visit.
  await page.locator("[data-testid^='piece-']").first().click();
  await page.keyboard.press("a");
  await page.locator("[data-node-id]").first().focus();
  await page.keyboard.press("Shift+ArrowUp");
  await expect(page.getByTestId("editor-edited")).toBeVisible();
  const moved = await page.getByTestId("node-y").inputValue();
  await page.getByTestId("editor-leave").click();
  await expect(page).toHaveURL(versionUrl);
  await page.getByTestId("open-editor").click();
  await expect(page.getByTestId("editor-edited")).toBeVisible({ timeout: 30_000 });
  await page.locator("[data-testid^='piece-']").first().click();
  await page.keyboard.press("a");
  await page.locator("[data-node-id]").first().focus();
  await expect(page.getByTestId("node-y")).toHaveValue(moved);
  await page.getByTestId("editor-versions").click();
  await expect(page.getByTestId("document-version")).toHaveCount(1);
});

// Screenshots for the PR; without SHOT_DIR there is no such test.
if (SHOT_DIR)
  test("captures the screen", async ({ page }, testInfo) => {
    const { locale, t } = projectLocale(testInfo);
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await openEditor(page, locale);
      const nodes = await editNodesOf(page, PIECE);
      await nodes.nth(2).focus();
      for (const theme of ["dark", "light"] as const) {
        await page.getByRole("button", { name: t.patternEditor.theme[theme] }).click();
        await page.screenshot({ path: `${SHOT_DIR}/${locale}-${width}-${theme}.png` });
      }
    }
  });
