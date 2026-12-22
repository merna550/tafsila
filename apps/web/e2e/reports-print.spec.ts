import { buildStatement, incomeReport, measurementCardReport, statementReport } from "@tafsila/test-fixtures";
import { expect, test, type Page } from "@playwright/test";
import type { ReportData } from "@tafsila/schemas";
import { projectLocale } from "./support/app";

/** Issue #454: the A4 print of each report kind on the dev routes; the API is mocked so the flow needs no sign-in or data. */
const REPORT_ID = "00000000-0000-4000-8000-0000000000f1";
const NOW = "2026-11-14T10:00:00.000Z";
/** Folder for the screenshots of the PR; the capture test runs only when it is set. */
const SHOT_DIR = process.env.SHOT_DIR;
/** Matches the page objects of a PDF (not the page tree). */
const PDF_PAGE = /\/Type\s*\/Page(?![a-zA-Z])/g;

/** The one client the mock knows. */
const CLIENT = {
  id: statementReport.client.id,
  name: statementReport.client.name,
  notes: null,
  phone: statementReport.client.phone,
  area: statementReport.client.area,
  tags: [],
  createdAt: NOW,
  summary: {
    measurementSetCount: 1,
    latestSizeLabel: "M",
    lastMeasurementAt: NOW,
    ordersCount: 3,
    lastOrder: null,
    balancePiastres: 100_000,
    overdue: false,
  },
};

/**
 * The previous reports the list shows.
 *
 * @returns The list JSON.
 */
function previousList() {
  const item = (number: string, kind: string, sentVia: string, name: string | null) => ({
    id: REPORT_ID,
    number,
    kind,
    client: name === null ? null : { id: CLIENT.id, name },
    from: "2026-01-01",
    to: "2026-11-14",
    sentVia,
    createdAt: NOW,
  });
  return {
    items: [
      item("2026/003", "client_statement", "whatsapp", CLIENT.name),
      item("2026/002", "workshop_income", "print", null),
      item("2026/001", "measurement_card", "print", "Mariam Khaled"),
    ],
    total: 3,
    limit: 20,
    offset: 0,
  };
}

/**
 * Mocks every API call the two dev pages make: the report for the print page and the preview, and empty lists for the rest.
 *
 * @param page - The page.
 * @param report - The report every answer carries.
 */
async function mockApi(page: Page, report: ReportData): Promise<void> {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
    const issued = { id: REPORT_ID, number: "2026/003", sentVia: "print", createdAt: NOW, report };
    if (path === "/clients") {
      return route.fulfill({ json: { items: [CLIENT], total: 1, limit: 100, offset: 0 } });
    }
    if (path === "/reports/preview") return route.fulfill({ json: { report } });
    if (path === "/reports") return route.fulfill({ json: previousList() });
    if (path.startsWith("/reports/")) return route.fulfill({ json: issued });
    return route.fulfill({ json: { items: [], total: 0, limit: 20, offset: 0 } });
  });
}

/**
 * Counts the pages of the A4 PDF the browser would print for the open page.
 *
 * @param page - The page.
 * @returns The page count.
 */
async function a4Pages(page: Page): Promise<number> {
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ preferCSSPageSize: true });
  await page.emulateMedia({ media: "screen" });
  return (pdf.toString("latin1").match(PDF_PAGE) ?? []).length;
}

test("print page: three kinds fit the A4 width with no frame, in the page language", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  for (const report of [statementReport, measurementCardReport, incomeReport]) {
    await page.unroute("**/api/**").catch(() => undefined);
    await mockApi(page, report);
    await page.goto(`${prefix}/dev/workshop/reports/print`);
    const sheet = page.getByTestId("report-sheet");
    await expect(sheet).toHaveAttribute("data-kind", report.kind);
    await expect(sheet.getByTestId("report-title")).toHaveText(t.reports.kinds[report.kind].title);
    await expect(page.getByTestId("workshop-shell")).toHaveCount(0);
    await page.emulateMedia({ media: "print" });
    await expect(page.getByTestId("print-now")).toBeHidden();
    const box = await sheet.boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(796); // 210 mm at 96 dpi is 794 px
    await page.emulateMedia({ media: "screen" });
    expect(await a4Pages(page)).toBe(1);
  }
});

test("a 60-row statement runs over pages, repeats its heading row and never splits a row", async ({
  page,
}, testInfo) => {
  const { prefix } = projectLocale(testInfo);
  await mockApi(page, buildStatement(60));
  await page.goto(`${prefix}/dev/workshop/reports/print`);
  await expect(page.getByTestId("report-orders").locator("tbody tr")).toHaveCount(60);
  expect(await a4Pages(page)).toBeGreaterThan(1);
  const styles = await page.evaluate(() => ({
    head: getComputedStyle(document.querySelector(".report-sheet thead") as Element).display,
    row: getComputedStyle(document.querySelector(".report-sheet tr") as Element).breakInside,
  }));
  expect(styles).toEqual({ head: "table-header-group", row: "avoid" });
});

// Not a check: the screenshots of the PR are taken by hand with SHOT_DIR set, so the test exists only then.
if (SHOT_DIR !== undefined) {
  test("capture the screenshots of the PR", async ({ page }, testInfo) => {
    const { prefix, locale } = projectLocale(testInfo);
    const size = testInfo.project.name.endsWith("mobile") ? "mobile" : "desktop";
    const hide = "nextjs-portal{display:none!important}";
    await mockApi(page, statementReport);
    await page.goto(`${prefix}/dev/workshop/reports`);
    await expect(page.getByTestId("previous-reports")).toContainText("2026/003");
    await page.addStyleTag({ content: hide });
    await page.screenshot({ path: `${SHOT_DIR}/form.${locale}.${size}.png`, fullPage: true });
    await page.getByRole("combobox").click();
    await page.getByRole("option", { name: CLIENT.name }).press("Enter");
    await page.locator('[data-action="preview"]').click();
    await expect(page.getByTestId("report-sheet")).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/preview.${locale}.${size}.png`, fullPage: true });
    await page.unroute("**/api/**");
    await mockApi(page, {
      ...statementReport,
      orders: [],
      payments: [],
      totals: { ...statementReport.totals!, remainingPiastres: 0 },
    });
    await page.goto(`${prefix}/dev/workshop/reports/print`);
    await expect(page.getByTestId("report-sheet")).toBeVisible();
    await page.addStyleTag({ content: hide });
    await page.screenshot({ path: `${SHOT_DIR}/print-empty.${locale}.${size}.png`, fullPage: true });
    for (const report of [statementReport, measurementCardReport, incomeReport]) {
      await page.unroute("**/api/**");
      await mockApi(page, report);
      await page.goto(`${prefix}/dev/workshop/reports/print`);
      await expect(page.getByTestId("report-sheet")).toBeVisible();
      await page.addStyleTag({ content: hide });
      await page.emulateMedia({ media: "print" });
      await page.screenshot({
        path: `${SHOT_DIR}/print-${report.kind}.${locale}.${size}.png`,
        fullPage: true,
      });
      await page.emulateMedia({ media: "screen" });
    }
  });
}
