import { expect, test, type Page } from "@playwright/test";

const DIALOG = "overlays-dialog-and-sheet--dialog-open";
const SHEET = "overlays-dialog-and-sheet--sheet-start";
const TOASTS = "layout-toast-and-appshell--toasts";
const DROPDOWN = "forms-text-fields--dropdown";

/**
 * Opens a story in an isolated iframe page.
 *
 * @param page - Playwright page.
 * @param id - Storybook story id.
 * @param direction - Reading direction global.
 */
async function open(page: Page, id: string, direction: "rtl" | "ltr" = "ltr"): Promise<void> {
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=direction:${direction};width:desktop`);
}

/**
 * Computed `animation-name` of the first element matching a selector.
 *
 * @param page - Playwright page.
 * @param selector - CSS selector.
 * @returns The animation name, or "none".
 */
const animationName = (page: Page, selector: string): Promise<string> =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).animationName);

test.describe("overlay motion", () => {
  test.use({ reducedMotion: "no-preference" });

  test("dialog, sheet and toast animate when motion is allowed", async ({ page }) => {
    await open(page, DIALOG);
    expect(await animationName(page, '[role="dialog"]')).toBe("pop-in");
    await open(page, SHEET);
    expect(await animationName(page, '[role="dialog"]')).toBe("slide-in-start");
    await open(page, TOASTS);
    expect(await animationName(page, 'li[data-state="open"]')).toBe("toast-in");
  });

  test("a sheet mirrors its slide through the direction sign", async ({ page }) => {
    for (const [direction, sign] of [
      ["rtl", "-1"],
      ["ltr", "1"],
    ] as const) {
      await open(page, SHEET, direction);
      const value = await page
        .locator('[role="dialog"]')
        .evaluate((el) => getComputedStyle(el).getPropertyValue("--dir-sign").trim());
      expect(value).toBe(sign);
    }
  });

  test("no horizontal scroll at 375 px with a sheet open", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await open(page, SHEET);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("turns every overlay animation off", async ({ page }) => {
    for (const id of [DIALOG, SHEET]) {
      await open(page, id);
      expect(await animationName(page, '[role="dialog"]')).toBe("none");
    }
    await open(page, TOASTS);
    expect(await animationName(page, 'li[data-state="open"]')).toBe("none");
  });

  test("a closed select leaves the DOM at once", async ({ page }) => {
    await open(page, DROPDOWN);
    await page.getByRole("combobox").click();
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);
  });
});
