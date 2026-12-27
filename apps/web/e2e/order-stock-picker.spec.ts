import { expect, test, type Locator, type Page } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { projectLocale, type Messages } from "./support/app";

/**
 * Opens the new-order drawer with a client, a title and a price filled in.
 *
 * @param page - The page.
 * @param prefix - Locale URL prefix.
 * @param t - Messages.
 * @returns The drawer.
 */
async function openDrawer(page: Page, prefix: string, t: Messages): Promise<Locator> {
  await page.goto(`${prefix}/orders`);
  await page.getByRole("button", { name: t.orders.new }).first().click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("combobox").first().click();
  await page.getByRole("option", { name: "Salma Adel" }).press("Enter");
  await drawer.getByLabel(t.orders.form.title).fill("Evening dress");
  await drawer.getByLabel(t.orders.form.price).fill("3200");
  return drawer;
}

/**
 * Signs up and makes the client the orders use.
 *
 * @param page - The page.
 * @param prefix - Locale URL prefix.
 * @param t - Messages.
 */
async function newWorkshop(page: Page, prefix: string, t: Messages): Promise<void> {
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await page.goto(`${prefix}/clients`);
  await page.getByRole("button", { name: t.clients.empty.action }).click();
  await page.getByLabel(t.clients.form.name, { exact: true }).fill("Salma Adel");
  await page.getByRole("button", { name: t.clients.form.save }).click();
  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
}

/** Issue #518: an item already in stock is picked for the fabric, remembered on the order, and the stock is not touched. */
test("pick a fabric from stock, save the order and see it again when editing", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(120_000);
  await newWorkshop(page, prefix, t);

  await page.goto(`${prefix}/stock`);
  await page.getByRole("button", { name: t.stock.empty.action }).click();
  const add = page.getByRole("dialog");
  await add.getByLabel(t.stock.add.fields.name).fill("Satin");
  await add.getByLabel(t.stock.add.fields.colour).fill("Navy");
  await add.getByRole("button", { name: t.stock.add.save }).click();
  await expect(add).toBeHidden();

  const drawer = await openDrawer(page, prefix, t);
  const fabric = drawer.getByRole("combobox", { name: t.orders.form.fabricNote });
  await fabric.fill("nav");
  await expect(page.getByRole("option", { name: /Satin · Navy/ })).toBeVisible();
  await page.getByRole("option", { name: /Satin · Navy/ }).click();
  await expect(fabric).toHaveValue("Satin · Navy");
  await expect(drawer.getByText(t.stock.picker.fromStock, { exact: false })).toBeVisible();
  await drawer.getByRole("button", { name: t.orders.form.save }).click();

  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Satin · Navy").first()).toBeVisible();
  await page.getByRole("button", { name: t.orders.detail.edit }).click();
  const edit = page.getByRole("dialog");
  await expect(edit.getByRole("combobox", { name: t.orders.form.fabricNote })).toHaveValue("Satin · Navy");
  await expect(edit.getByText(t.stock.picker.fromStock, { exact: false })).toBeVisible();

  // Typing over the text unlinks it: the line under the field goes away.
  await edit.getByRole("combobox", { name: t.orders.form.fabricNote }).fill("Satin · Navy blue");
  await expect(edit.getByText(t.stock.picker.fromStock, { exact: false })).toBeHidden();
});

/** Issue #518: with an empty stock, "Add to stock" opens the add dialog inside the drawer and selects the new item; the form keeps what was typed. */
test("add the fabric to stock from the order form and keep the form", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(120_000);
  await newWorkshop(page, prefix, t);

  const drawer = await openDrawer(page, prefix, t);
  const fabric = drawer.getByRole("combobox", { name: t.orders.form.fabricNote });
  await fabric.click();
  await page.getByRole("option", { name: t.stock.picker.add }).click();
  const add = page.getByRole("dialog", { name: t.stock.add.title });
  await expect(add.getByLabel(t.stock.add.fields.name)).toHaveValue("");
  await add.getByLabel(t.stock.add.fields.name).fill("Crepe");
  await add.getByLabel(t.stock.add.fields.colour).fill("Black");
  await add.getByRole("button", { name: t.stock.add.save }).click();

  // The outer order was not submitted by the inner dialog; everything typed before is still there.
  await expect(add).toBeHidden();
  await expect(drawer).toBeVisible();
  await expect(fabric).toHaveValue("Crepe · Black");
  await expect(drawer.getByLabel(t.orders.form.title)).toHaveValue("Evening dress");
  await drawer.getByRole("button", { name: t.orders.form.save }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Crepe · Black").first()).toBeVisible();
});

/** Issue #518: free text still works, Enter on an open list does not submit, and Escape closes the list before the drawer. */
test("type the fabric by hand and use the keyboard on the list", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(120_000);
  await newWorkshop(page, prefix, t);

  const drawer = await openDrawer(page, prefix, t);
  const fabric = drawer.getByRole("combobox", { name: t.orders.form.fabricNote });
  await fabric.fill("Plain cotton");
  await expect(fabric).toHaveAttribute("aria-expanded", "true");
  await fabric.press("Escape");
  await expect(fabric).toHaveAttribute("aria-expanded", "false");
  await expect(drawer).toBeVisible();
  await fabric.fill("Plain cotton 2");
  await fabric.press("Enter");
  await expect(drawer).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${prefix}/orders$`));
  await fabric.fill("Plain cotton");
  await drawer.getByRole("button", { name: t.orders.form.save }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Plain cotton").first()).toBeVisible();
});
