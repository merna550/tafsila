import { expect, test, type Page } from "@playwright/test";

const BOARD = "feedback-states--skeleton-board";
const PROFILE = "feedback-states--skeleton-profile";

/**
 * Opens a story in an isolated iframe page.
 *
 * @param page - Playwright page.
 * @param id - Storybook story id.
 * @returns Resolves when the story page has loaded.
 */
const open = (page: Page, id: string): Promise<unknown> =>
  page.goto(`/iframe.html?id=${id}&viewMode=story&globals=direction:ltr;width:desktop`);

test.describe("skeleton shimmer", () => {
  test.use({ reducedMotion: "no-preference" });

  test("shimmers when motion is allowed, and the board has six columns", async ({ page }) => {
    await open(page, BOARD);
    const board = page.getByTestId("skeleton-board");
    await expect(board).toBeVisible();
    await expect(board.locator("> div")).toHaveCount(6);
    const name = await board
      .locator(".skeleton-shimmer")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(name).toBe("shimmer");
  });

  test("does not overflow at 390 px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open(page, PROFILE);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the skeleton is still", async ({ page }) => {
    await open(page, BOARD);
    const name = await page
      .getByTestId("skeleton-board")
      .locator(".skeleton-shimmer")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(name).toBe("none");
  });
});
