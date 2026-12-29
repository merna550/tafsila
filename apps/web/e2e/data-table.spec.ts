import { expect, test, type Page } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { projectLocale } from "./support/app";

/** Clients the mocked API holds (two pages of 20). */
const TOTAL = 24;
const PAGE_SIZE = 20;

/**
 * Answers `GET /api/clients?limit&offset` with `TOTAL` clients, so the pager has a second page.
 *
 * @param page - The page.
 */
async function mockClients(page: Page): Promise<void> {
  await page.route(/\/api\/clients\?/, async (route) => {
    const url = new URL(route.request().url());
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = Number(url.searchParams.get("limit") ?? PAGE_SIZE);
    const items = Array.from({ length: Math.max(0, Math.min(limit, TOTAL - offset)) }, (_, index) => {
      const n = offset + index + 1;
      return {
        id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
        name: `Client ${String(n).padStart(2, "0")}`,
        notes: null,
        phone: "+201000000011",
        area: "Nasr City",
        tags: [],
        createdAt: "2026-10-11T10:00:00.000Z",
        summary: {
          measurementSetCount: 0,
          latestSizeLabel: null,
          lastMeasurementAt: null,
          ordersCount: 0,
          lastOrder: null,
          balancePiastres: 0,
          overdue: false,
        },
      };
    });
    await route.fulfill({ json: { items, total: TOTAL, limit, offset } });
  });
}

/**
 * Measures how far the page scrolls sideways.
 *
 * @param page - The page.
 * @returns Pixels of horizontal overflow (0 or less when none).
 */
function overflowOf(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

/** Issue #560: the clients list pages with numbers, remembers the row density and turns into cards on a phone. */
test("clients: page 2 and back, density kept after reload, cards at 390 px", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(90_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await mockClients(page);
  const range = (from: number, to: number): string =>
    t.dataTable.pagination.range
      .replace("{from}", String(from))
      .replace("{to}", String(to))
      .replace("{total}", String(TOTAL));

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${prefix}/clients`);
  await expect(page.getByText(range(1, 20))).toBeVisible();
  await page.getByRole("button", { name: t.dataTable.pagination.page.replace("{page}", "2") }).click();
  await expect(page.getByText(range(21, 24))).toBeVisible();
  await expect(page.getByRole("link", { name: /Client 24/ })).toBeVisible();
  await page.getByRole("button", { name: t.dataTable.pagination.page.replace("{page}", "1") }).click();
  await expect(page.getByText(range(1, 20))).toBeVisible();

  // The density is one choice per device: it survives a reload.
  const compact = page.getByRole("button", { name: t.dataTable.density.compact });
  await compact.click();
  await expect(compact).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: t.dataTable.density.compact })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // On a phone the table is gone, each client is a card and nothing scrolls sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Client 01/ })).toBeVisible();
  expect(await overflowOf(page)).toBeLessThanOrEqual(0);
});

/** Issue #560: the stock list sorts by a header with the keyboard and becomes cards at 390 px. */
test("stock: sort by remaining with the keyboard, cards at 390 px", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(90_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${prefix}/stock`);
  await page.getByRole("button", { name: t.stock.empty.action }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(t.stock.add.fields.name).fill("Linen");
  await dialog.getByLabel(t.stock.add.fields.lowAt).fill("2");
  await dialog.getByRole("button", { name: t.stock.add.save }).click();
  await expect(dialog).toBeHidden();

  const header = page.getByRole("columnheader", { name: t.stock.table.remaining });
  await header.getByRole("button").focus();
  await page.keyboard.press("Enter");
  await expect(header).toHaveAttribute("aria-sort", "ascending");
  await page.keyboard.press("Space");
  await expect(header).toHaveAttribute("aria-sort", "descending");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: t.stock.actions.moreFor.replace("{name}", "Linen") }),
  ).toBeVisible();
  expect(await overflowOf(page)).toBeLessThanOrEqual(0);
});
