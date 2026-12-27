import { expect, test } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { projectLocale } from "./support/app";

/** Issue #440: add an item, buy stock, refuse a use above what is held, use it on an order, adjust it, see the low banner and the order page card. */
test("add an item, buy, use on an order, adjust, and see it on the order page", async ({
  page,
}, testInfo) => {
  const { locale, prefix, t } = projectLocale(testInfo);
  test.setTimeout(120_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();

  /**
   * Text of a quantity in metres as the page writes it, for example "5.0 m" or "٥٫٠ م".
   *
   * @param amount - Metres.
   * @returns The text.
   */
  const metres = (amount: number): string =>
    t.stock.quantity.metres.replace(
      "{amount}",
      new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(amount),
    );
  /**
   * Name of a row button for the Satin item.
   *
   * @param template - Message with a {name} placeholder.
   * @returns The accessible name.
   */
  const forSatin = (template: string): string => template.replace("{name}", "Satin · Navy");
  /**
   * Opens the Satin row's menu with the mouse and picks an entry.
   *
   * @param template - The entry's accessible name template.
   */
  const chooseFromMenu = async (template: string): Promise<void> => {
    await page.getByRole("button", { name: forSatin(t.stock.actions.moreFor) }).click();
    await page.getByRole("menuitem", { name: forSatin(template) }).click();
  };

  // A client and an order to use the cloth on.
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

  // An empty stock offers the first item; the item is added with a low level of 2 m.
  await page.goto(`${prefix}/stock`);
  await page.getByRole("button", { name: t.stock.empty.action }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(t.stock.add.fields.name).fill("Satin");
  await dialog.getByLabel(t.stock.add.fields.colour).fill("Navy");
  await dialog.getByLabel(t.stock.add.fields.lowAt).fill("2");
  await dialog.getByRole("button", { name: t.stock.add.save }).click();
  await expect(dialog).toBeHidden();
  // The list is a table on a wide screen and cards on a phone, so the quantity is read from the whole page area.
  const row = page.getByRole("main");
  await expect(page.getByRole("button", { name: forSatin(t.stock.actions.purchaseFor) })).toBeVisible();

  // A purchase of 5 m shows in the row.
  await page.getByRole("button", { name: forSatin(t.stock.actions.purchaseFor) }).click();
  await dialog.getByLabel(t.stock.movement.quantity.purchase.cm).fill("5");
  await dialog.getByRole("button", { name: t.stock.movement.confirm.purchase }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toContainText(metres(5));

  // Using more than is held is refused inside the dialog and nothing changes.
  await chooseFromMenu(t.stock.actions.useFor);
  await dialog.getByRole("combobox").click();
  await page.getByRole("option", { name: /Evening dress/ }).press("Enter");
  await dialog.getByLabel(t.stock.movement.quantity.use.cm).fill("6");
  await dialog.getByRole("button", { name: t.stock.movement.confirm.use }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog).toBeVisible();

  // Using 2 m on the order works.
  await dialog.getByLabel(t.stock.movement.quantity.use.cm).fill("2");
  await dialog.getByRole("button", { name: t.stock.movement.confirm.use }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toContainText(metres(3));

  // An adjustment needs a reason; with one, the count drops to the low level and the banner appears.
  await chooseFromMenu(t.stock.actions.adjustFor);
  await dialog.getByLabel(t.stock.movement.quantity.adjust.cm).fill("-1");
  await dialog.getByRole("button", { name: t.stock.movement.confirm.adjust }).click();
  await expect(dialog.getByText(t.stock.errors.required)).toBeVisible();
  await dialog.getByLabel(t.stock.movement.note).fill("Counted again");
  await dialog.getByRole("button", { name: t.stock.movement.confirm.adjust }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toContainText(metres(2));
  await expect(page.getByRole("region", { name: t.stock.low.label })).toBeVisible();

  // The order page lists what was used on it.
  await page.goto(orderUrl);
  const card = page.getByTestId("order-stock-card");
  await expect(card).toContainText("Satin · Navy");
  await expect(card).toContainText(metres(2));
});

/** Issue #519: a row has one visible button and a menu that works with the keyboard; the page does not scroll sideways on a phone. */
test("the row menu opens with the keyboard and hides an item", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(90_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await page.goto(`${prefix}/stock`);
  await page.getByRole("button", { name: t.stock.empty.action }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(t.stock.add.fields.name).fill("Linen");
  await dialog.getByLabel(t.stock.add.fields.lowAt).fill("2");
  await dialog.getByRole("button", { name: t.stock.add.save }).click();
  await expect(dialog).toBeHidden();

  const trigger = page.getByRole("button", { name: t.stock.actions.moreFor.replace("{name}", "Linen") });
  await expect(trigger).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByText(t.stock.archived)).toBeVisible();
});
