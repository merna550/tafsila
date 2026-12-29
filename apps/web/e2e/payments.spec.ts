import { expect, test } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { projectLocale } from "./support/app";

/** Issue #447: record a half payment from the payments page, the rest from the page, see the cards and the order follow, then void the last one with a reason. */
test("record from the payments page, see the order paid, void with a reason", async ({ page }, testInfo) => {
  const { locale, prefix, t } = projectLocale(testInfo);
  test.setTimeout(150_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();

  /**
   * Money as the pages write it, for example "EGP 1,600" or "١٬٦٠٠ ج.م".
   *
   * @param pounds - Whole pounds.
   * @returns The text.
   */
  const money = (pounds: number): string =>
    t.orders.money.replace("{amount}", new Intl.NumberFormat(locale).format(pounds));
  const dialogT = t.orders.paymentDialog;

  // A client and an order of 3200.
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
  const orderUrl = page.url();

  // The page opens empty: nothing collected, 3200 owed.
  await page.goto(`${prefix}/payments`);
  const main = page.getByRole("main");
  await expect(main.locator('[data-card="owed"]')).toContainText(money(3200));
  await expect(main.locator('[data-card="collected"]')).toContainText(money(0));

  // Half of the order, from the page: the picker names the order, "half" fills 1600.
  await page.getByRole("button", { name: t.payments.record }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox").first()).toContainText("Evening dress");
  await dialog.getByRole("button", { name: dialogT.quick.half }).click();
  await expect(dialog.getByLabel(dialogT.amount)).toHaveValue("1600");
  await expect(dialog.getByText(dialogT.paidInFull)).toBeHidden();
  await dialog.getByRole("button", { name: dialogT.confirm }).click();
  await expect(dialog).toBeHidden();
  await expect(main.locator('[data-card="collected"]')).toContainText(money(1600));
  await expect(main.locator('[data-card="owed"]')).toContainText(money(1600));
  await expect(main).toContainText("Salma Adel");

  // The rest: "full remaining" is the default and the dialog says the order will be paid in full.
  await page.getByRole("button", { name: t.payments.record }).click();
  await expect(dialog.getByLabel(dialogT.amount)).toHaveValue("1600");
  await expect(dialog.getByText(dialogT.paidInFull)).toBeVisible();
  await dialog.getByRole("button", { name: dialogT.confirm }).click();
  await expect(dialog).toBeHidden();
  await expect(main.locator('[data-card="collected"]')).toContainText(money(3200));
  await expect(main.locator('[data-card="owed"]')).toContainText(money(0));

  // Search narrows the movements; the year period keeps the numbers (both payments are today).
  await page.getByRole("searchbox").fill("zzz-nobody");
  await expect(main.getByText(t.payments.noResults.title)).toBeVisible();
  await page.getByRole("searchbox").fill("Salma");
  await expect(main).toContainText("Evening dress");
  await page.getByRole("button", { name: t.payments.period.year }).click();
  await expect(main.locator('[data-card="collected"]')).toContainText(money(3200));

  // The order is paid in full and lists both payments.
  await page.goto(orderUrl);
  // The history sits in a narrow column, so it shows as cards; each live payment has one void button.
  const voidButtons = page.getByRole("button", {
    name: t.orders.account.history.voidFor.split("{amount}")[0],
  });
  await expect(voidButtons).toHaveCount(2);
  await expect(page.getByRole("button", { name: t.orders.account.record })).toBeDisabled();

  // Void the last payment: the reason is required, then the row is struck out and the balance returns.
  await voidButtons.last().click();
  const voiding = page.getByRole("dialog");
  await expect(voiding.getByRole("button", { name: t.orders.voidDialog.confirm })).toBeDisabled();
  await voiding.getByLabel(t.orders.voidDialog.reason).fill("Recorded twice");
  await voiding.getByRole("button", { name: t.orders.voidDialog.confirm }).click();
  await expect(voiding).toBeHidden();
  await expect(page.getByRole("main")).toContainText(
    t.orders.account.history.voidReason.replace("{reason}", "Recorded twice"),
  );
  await expect(page.getByRole("button", { name: t.orders.account.record })).toBeEnabled();

  // The page follows: collected is 1600 again and 1600 is owed.
  await page.goto(`${prefix}/payments`);
  await expect(main.locator('[data-card="collected"]')).toContainText(money(1600));
  await expect(main.locator('[data-card="owed"]')).toContainText(money(1600));

  // Owed by client: she appears with what she owes, and the late card has no link while nothing is late.
  await page.getByRole("tab", { name: t.payments.tabs.outstanding }).click();
  await expect(main).toContainText("Salma Adel");
  await expect(main.getByRole("button", { name: t.payments.cards.lateLink })).toBeHidden();
});
