import { expect, test, type Page } from "@playwright/test";

const TABS = "display-tabs-and-table--tabs-story";
const OPTION = "forms-option-cards--default";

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

test.describe("interaction motion", () => {
  test.use({ reducedMotion: "no-preference", hasTouch: false });

  test("an option card rises 3px on hover", async ({ page }) => {
    await open(page, OPTION);
    const card = page.getByRole("radio").first();
    const before = (await card.boundingBox())?.y ?? 0;
    await card.hover();
    await expect.poll(async () => Math.round(before - ((await card.boundingBox())?.y ?? 0))).toBe(3);
  });

  for (const direction of ["ltr", "rtl"] as const) {
    test(`the tabs indicator follows the selected tab (${direction})`, async ({ page }) => {
      await open(page, TABS, direction);
      const tabs = page.getByRole("tab");
      await tabs.nth(1).click();
      const tab = await tabs.nth(1).boundingBox();
      const line = page.locator("[data-indicator]").first();
      await expect
        .poll(async () => Math.abs(((await line.boundingBox())?.x ?? 0) - (tab?.x ?? 99)))
        .toBeLessThan(2);
      expect(Math.abs(((await line.boundingBox())?.width ?? 0) - (tab?.width ?? 99))).toBeLessThan(2);
    });
  }
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("hover does not move a card and the indicator has no transition", async ({ page }) => {
    await open(page, OPTION);
    const card = page.getByRole("radio").first();
    const before = (await card.boundingBox())?.y ?? 0;
    await card.hover();
    await expect(card).toHaveCSS("translate", "none");
    expect((await card.boundingBox())?.y ?? 1).toBe(before);
    await open(page, TABS);
    const duration = await page
      .locator("[data-indicator]")
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(duration).toBe("0s");
  });
});
