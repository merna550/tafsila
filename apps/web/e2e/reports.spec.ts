import { expect, test, type Page } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { projectLocale } from "./support/app";

/** What the page recorded instead of really printing or opening WhatsApp. */
declare global {
  interface Window {
    __printCount?: number;
    __opened?: string[];
  }
}

/**
 * Replaces `window.print` and `window.open` with recorders, so a test can see them called without a dialog or a new tab.
 *
 * @param page - The page.
 */
async function recordPrintAndOpen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__printCount = 0;
    window.__opened = [];
    window.print = () => {
      window.__printCount = (window.__printCount ?? 0) + 1;
    };
    window.open = (url) => {
      window.__opened?.push(String(url));
      return null;
    };
  });
}

/** Issue #454: issue a statement by printing, send the next one on WhatsApp, check numbers, the print page, the other two kinds and the client page shortcut. */
test("reports: preview, print with a number, WhatsApp, previous reports, income, card, client shortcut", async ({
  page,
}, testInfo) => {
  const { locale, prefix, t } = projectLocale(testInfo);
  test.setTimeout(180_000);
  await recordPrintAndOpen(page);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();

  /**
   * Money as the pages write it, for example "EGP 1,600" or "1,600 ج.م".
   *
   * @param pounds - Whole pounds.
   * @returns The text.
   */
  const money = (pounds: number): string =>
    t.orders.money.replace("{amount}", new Intl.NumberFormat(locale).format(pounds));
  const dialogT = t.orders.paymentDialog;

  // A client with an order of 3200 and a payment of 1600.
  await page.goto(`${prefix}/clients`);
  await page.getByRole("button", { name: t.clients.empty.action }).click();
  await page.getByLabel(t.clients.form.name, { exact: true }).fill("Salma Adel");
  await page.getByRole("button", { name: t.clients.form.save }).click();
  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
  const clientUrl = page.url();
  await page.goto(`${prefix}/orders`);
  await page.getByRole("button", { name: t.orders.new }).first().click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("combobox").first().click();
  await page.getByRole("option", { name: "Salma Adel" }).press("Enter");
  await drawer.getByLabel(t.orders.form.title).fill("Evening dress");
  await drawer.getByLabel(t.orders.form.price).fill("3200");
  await drawer.getByRole("button", { name: t.orders.form.save }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  await page.goto(`${prefix}/payments`);
  await page.getByRole("button", { name: t.payments.record }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: dialogT.quick.half }).click();
  await dialog.getByRole("button", { name: dialogT.confirm }).click();
  await expect(dialog).toBeHidden();

  // The sidebar has the entry and the screen starts with nothing issued.
  await page.goto(`${prefix}/reports`);
  const main = page.getByRole("main");
  await expect(page.getByRole("link", { name: t.nav.reports })).toHaveAttribute("aria-current", "page");
  await expect(main.getByTestId("previous-reports")).toContainText(t.reports.previous.empty);
  await expect(main.locator('[data-action="preview"]')).toBeDisabled();

  // Client statement: pick her with the keyboard, preview shows the data and takes no number.
  await main.getByRole("combobox").click();
  await page.getByRole("option", { name: "Salma Adel" }).press("Enter");
  await main.locator('[data-action="preview"]').click();
  const sheet = main.getByTestId("report-sheet");
  await expect(sheet.locator('[data-total="remaining"]')).toContainText(money(1600));
  await expect(sheet.locator('[data-total="paid"]')).toContainText(money(1600));
  await expect(sheet.getByTestId("report-orders")).toContainText("Evening dress");
  await expect(sheet.getByTestId("report-payments")).toBeVisible();
  await expect(sheet.getByTestId("report-number")).toBeHidden();
  await expect(main.getByTestId("previous-reports")).toContainText(t.reports.previous.empty);

  // Switching a part off changes the preview after the next press.
  await main.locator('[data-include="orders"]').click();
  await expect(sheet).toBeHidden();
  await main.locator('[data-action="preview"]').click();
  await expect(main.getByTestId("report-orders")).toBeHidden();
  await expect(main.getByTestId("report-payments")).toBeVisible();
  await main.locator('[data-include="orders"]').click();

  // Print: issues number 001, opens the print page, which asks the browser to print.
  await main.locator('[data-action="print"]').click();
  await expect(page).toHaveURL(/\/reports\/[0-9a-f-]{36}\/print\?auto=1$/);
  const printSheet = page.getByTestId("report-sheet");
  await expect(printSheet.getByTestId("report-number")).toContainText(/\d{4}\/001/);
  await expect(printSheet.getByTestId("report-client")).toContainText("Salma Adel");
  await expect(printSheet.getByTestId("report-orders")).toContainText("Evening dress");
  await expect(printSheet.getByTestId("report-payments")).toBeVisible();
  await expect(printSheet.getByTestId("report-issued-line")).toBeVisible();
  await expect(page.getByTestId("workshop-shell")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__printCount)).toBeGreaterThan(0);

  // WhatsApp: the second report is 002 and the link carries the report text.
  await page.goto(`${prefix}/reports?kind=client_statement&client=${clientUrl.split("/").pop() ?? ""}`);
  await expect(main.getByRole("combobox")).toContainText("Salma Adel");
  await main.locator('[data-action="whatsapp"]').click();
  await expect.poll(() => page.evaluate(() => window.__opened?.length ?? 0)).toBe(1);
  const opened = await page.evaluate(() => window.__opened?.[0] ?? "");
  expect(decodeURIComponent(opened)).toMatch(/\d{4}\/002/);
  const previous = main.getByTestId("previous-reports");
  await expect(previous).toContainText(/\d{4}\/002/);
  await expect(previous).toContainText(/\d{4}\/001/);

  // Opening a previous report shows its print page again.
  await previous.getByRole("link").first().click();
  await expect(page.getByTestId("report-number")).toContainText(/\d{4}\/002/);

  // The workshop income report shows what was collected and needs no client.
  await page.goto(`${prefix}/reports`);
  await main.getByRole("radio", { name: t.reports.kinds.workshop_income.title }).click();
  await expect(main.getByRole("combobox")).toHaveCount(0);
  await main.locator('[data-action="preview"]').click();
  await expect(main.locator('[data-total="collected"]')).toContainText(money(1600));
  await expect(main.getByTestId("report-by-method")).toBeVisible();

  // The measurement card for a client without a set says so.
  await main.getByRole("radio", { name: t.reports.kinds.measurement_card.title }).click();
  await main.getByRole("combobox").click();
  await page.getByRole("option", { name: "Salma Adel" }).press("Enter");
  await main.locator('[data-action="preview"]').click();
  await expect(main.getByTestId("report-card-empty")).toBeVisible();

  // The client page's button opens the screen with her chosen.
  await page.goto(clientUrl);
  await page.getByRole("link", { name: t.reports.clientButton }).click();
  await expect(page).toHaveURL(/\/reports\?kind=client_statement&client=[0-9a-f-]{36}$/);
  await expect(main.getByRole("combobox")).toContainText("Salma Adel");

  // On a phone the screen does not scroll sideways.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(main.getByRole("heading", { name: t.reports.title, level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
