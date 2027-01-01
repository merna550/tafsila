import { expect, test, type Page } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { signInAsAdmin } from "./support/admin";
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

/** Payments the mocked API holds (two pages of 20). */
const PAYMENTS_TOTAL = 24;

/**
 * Answers `GET /api/order-payments?limit&offset` (the movements list only) with `PAYMENTS_TOTAL` payments.
 *
 * @param page - The page.
 */
async function mockPayments(page: Page): Promise<void> {
  await page.route(/\/api\/order-payments\?/, async (route) => {
    const url = new URL(route.request().url());
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = Number(url.searchParams.get("limit") ?? PAGE_SIZE);
    const items = Array.from(
      { length: Math.max(0, Math.min(limit, PAYMENTS_TOTAL - offset)) },
      (_, index) => {
        const n = offset + index + 1;
        const suffix = String(n).padStart(12, "0");
        return {
          id: `00000000-0000-4000-8000-${suffix}`,
          orderId: "00000000-0000-4000-8000-0000000000c2",
          orderNumber: 1000 + n,
          orderTitle: `Dress ${String(n).padStart(2, "0")}`,
          client: { id: "00000000-0000-4000-8000-0000000000b1", name: `Payer ${String(n).padStart(2, "0")}` },
          amountPiastres: 10000 * n,
          method: "cash",
          paidOn: "2026-12-14",
          receivedBy: "Mona",
          note: null,
          status: "partial",
          createdAt: "2026-12-14T10:00:00.000Z",
        };
      },
    );
    await route.fulfill({ json: { items, total: PAYMENTS_TOTAL, limit, offset } });
  });
}

/** Issue #560: the payments movements page with numbers and become cards at 390 px. */
test("payments: page 2 and back, cards at 390 px", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(90_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await mockPayments(page);
  const range = (from: number, to: number): string =>
    t.dataTable.pagination.range
      .replace("{from}", String(from))
      .replace("{to}", String(to))
      .replace("{total}", String(PAYMENTS_TOTAL));

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${prefix}/payments`);
  await expect(page.getByText(range(1, 20))).toBeVisible();
  await page.getByRole("button", { name: t.dataTable.pagination.page.replace("{page}", "2") }).click();
  await expect(page.getByText(range(21, 24))).toBeVisible();
  await expect(page.getByRole("rowheader", { name: /Payer 24/ })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.locator("strong:visible", { hasText: "Payer 24" })).toBeVisible();
  expect(await overflowOf(page)).toBeLessThanOrEqual(0);
});

/** Issue #560: the orders list sorts by a header and becomes cards at 390 px. */
test("orders list: sort by the due header, cards at 390 px", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(120_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await page.goto(`${prefix}/clients`);
  await page.getByRole("button", { name: t.clients.empty.action }).click();
  await page.getByLabel(t.clients.form.name, { exact: true }).fill("Salma Adel");
  await page.getByRole("button", { name: t.clients.form.save }).click();
  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
  await page.goto(`${prefix}/orders`);
  await page.getByRole("button", { name: t.orders.new }).first().click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("combobox").first().click();
  await page.getByRole("option", { name: "Salma Adel" }).press("Enter");
  await drawer.getByLabel(t.orders.form.title).fill("Evening dress");
  await drawer.getByLabel(t.orders.form.price).fill("3200");
  await drawer.getByRole("button", { name: t.orders.form.save }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${prefix}/orders?view=list`);
  const header = page.getByRole("columnheader", { name: t.orders.list.remaining });
  await header.getByRole("button").focus();
  await page.keyboard.press("Enter");
  await expect(header).toHaveAttribute("aria-sort", "ascending");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Evening dress" })).toBeVisible();
  expect(await overflowOf(page)).toBeLessThanOrEqual(0);
});

/** Issue #560: the admin lists (users, fabrics, rules) sort or page, and become cards at 390 px. */
test("admin lists: users, fabrics and rules are cards at 390 px, fabrics sort by name", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(90_000);
  await signInAsAdmin(page, t, prefix);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${prefix}/admin/fabrics`);
  const header = page.getByRole("columnheader", { name: t.admin.fabrics.columns.fabric });
  await header.getByRole("button").focus();
  await page.keyboard.press("Enter");
  await expect(header).toHaveAttribute("aria-sort", "ascending");

  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/admin/users", "/admin/fabrics", "/admin/fabric-rules"]) {
    await page.goto(`${prefix}${path}`);
    if (path !== "/admin/fabric-rules") {
      await expect(
        page
          .getByRole("list")
          .filter({ has: page.getByRole("link") })
          .first(),
      ).toBeVisible();
    }
    await expect(page.getByRole("table")).toHaveCount(0);
    expect(await overflowOf(page)).toBeLessThanOrEqual(0);
  }
});

/** Issue #560: a measurement grid stays a table at 390 px; it scrolls inside its box and the measurement column stays in view. */
test("size grid: scrolls inside its box at 390 px with the measurement column in view", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(90_000);
  await signInAsAdmin(page, t, prefix);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${prefix}/admin/sizes`);
  const rowHeader = page.getByRole("rowheader", { name: t.measurements.labels.waist, exact: true });
  await rowHeader.scrollIntoViewIfNeeded();
  await expect(rowHeader).toBeVisible();
  expect(await overflowOf(page)).toBeLessThanOrEqual(0);
  await rowHeader.evaluate((th) => {
    const box = th.closest("table")?.parentElement;
    if (box) box.scrollLeft = (getComputedStyle(box).direction === "rtl" ? -1 : 1) * 10_000;
  });
  await expect(rowHeader).toBeInViewport();
});

/**
 * Makes the home chart end in January whatever today is: August to January are the widest English month names, which
 * once pushed the page sideways only after the year changed (#601).
 *
 * @param page - The page.
 */
async function pinChartMonths(page: Page): Promise<void> {
  const months = ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2027-01"];
  await page.route("**/api/workshop/home", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    const monthly = months.map((month) => ({ month, collectedPiastres: 0 }));
    await route.fulfill({ response, json: { ...body, monthly } });
  });
}

/** Issue #560: the home chart keeps its screen-reader table (month as row header) and the page does not scroll sideways at 390 px. */
test("workshop home: chart table is still read by assistive technology at 390 px", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(90_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await pinChartMonths(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${prefix}/home`);
  const table = page.getByRole("table", { name: t.workshopHome.chart.title });
  await expect(table).toBeAttached();
  await expect(table.getByRole("rowheader")).toHaveCount(6);
  expect(await overflowOf(page)).toBeLessThanOrEqual(0);
});
