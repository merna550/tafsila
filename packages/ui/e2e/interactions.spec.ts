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

const TABLE = "display-table--default";
const SELECTED = "display-table--selected";
const CARDS = "display-table--cards";

for (const direction of ["ltr", "rtl"] as const) {
  test.describe(`table (${direction})`, () => {
    test.use({ reducedMotion: "no-preference" });

    test("Enter on a sort header sorts, Space cycles to descending, and aria-sort follows", async ({
      page,
    }) => {
      await open(page, TABLE, direction);
      const amount = page.getByRole("columnheader").nth(2);
      await amount.getByRole("button").focus();
      await page.keyboard.press("Enter");
      await expect(amount).toHaveAttribute("aria-sort", "ascending");
      await page.keyboard.press("Space");
      await expect(amount).toHaveAttribute("aria-sort", "descending");
      await expect(page.locator("[aria-sort]")).toHaveCount(1);
    });

    test("Space on a row checkbox shows the bulk bar and announces the count", async ({ page }) => {
      await open(page, SELECTED, direction);
      const boxes = page.getByRole("checkbox");
      await boxes.nth(2).focus();
      await page.keyboard.press("Space");
      await expect(page.getByTestId("table-bulk-bar")).toBeVisible();
      await expect(page.getByRole("status")).toContainText("2");
      await expect(boxes.first()).toHaveAttribute("aria-checked", "mixed");
    });

    test("at phone width the rows become cards and nothing scrolls sideways", async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 700 });
      await open(page, CARDS, direction);
      await expect(page.getByRole("table")).toBeHidden();
      await expect(page.getByRole("listitem")).toHaveCount(3);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow).toBe(false);
    });
  });
}

test.describe("table with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the bulk bar does not animate", async ({ page }) => {
    await open(page, SELECTED);
    const name = await page
      .getByTestId("table-bulk-bar")
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(name).toBe("none");
  });
});
