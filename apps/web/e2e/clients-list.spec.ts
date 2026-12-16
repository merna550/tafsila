import { expect, test, type Page } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { projectLocale, type Messages } from "./support/app";

/**
 * Adds a client with a phone from the dialog; the app opens her profile.
 *
 * @param page - The page.
 * @param t - Messages of the page language.
 * @param who - Her name, her phone and `first`: true when the account has no client yet (the empty state has its own button).
 */
async function addClient(
  page: Page,
  t: Messages,
  who: { name: string; phone: string; first: boolean },
): Promise<void> {
  const { name, phone, first } = who;
  await page
    .getByRole("button", { name: first ? t.clients.empty.action : t.clients.new })
    .first()
    .click();
  await page.getByLabel(t.clients.form.name, { exact: true }).fill(name);
  await page.getByLabel(t.clients.form.phone).fill(phone);
  await page.getByLabel(t.clients.form.area).fill("Nasr City");
  await page.getByRole("button", { name: t.clients.form.save }).click();
  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

/** Issue #437: the list finds a client by phone and filters by "owes"; her page opens the order drawer with her chosen and shows each tab. */
test("search by phone, the owes filter and a new order from the profile", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(120_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await page.goto(`${prefix}/clients`);

  await addClient(page, t, { name: "Salma Adel", phone: "0101 111 2233", first: true });
  // The profile header shows her phone and area, and the five tabs.
  await expect(page.getByText("010 1111 2233")).toBeVisible();
  await expect(page.getByText("Nasr City")).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(5);

  // "New order for her" opens the drawer with her already chosen; she owes the full price afterwards.
  await page.getByRole("button", { name: t.clients.profile.newOrder }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("combobox").first()).toContainText("Salma Adel");
  await drawer.getByLabel(t.orders.form.title).fill("Evening dress");
  await drawer.getByLabel(t.orders.form.price).fill("1000");
  await drawer.getByRole("button", { name: t.orders.form.save }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);

  // Her second client has no order.
  await page.goto(`${prefix}/clients`);
  await addClient(page, t, { name: "Hoda Said", phone: "0102 222 3344", first: false });

  // Back on her profile the payments tab lists the order with what remains.
  await page.goto(`${prefix}/clients`);
  await page.getByRole("link", { name: /Salma Adel/ }).click();
  await page.getByRole("tab", { name: t.clients.profile.tabs.payments }).click();
  await expect(page.getByRole("link", { name: "Evening dress" })).toBeVisible();

  // Search by the last digits of a phone.
  await page.goto(`${prefix}/clients`);
  await expect(page.getByRole("link", { name: /Hoda Said/ }).first()).toBeVisible();
  await page.getByLabel(t.clients.search.label).fill("3344");
  await expect(page.getByRole("link", { name: /Hoda Said/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Salma Adel/ })).toHaveCount(0);

  // The owes filter keeps only the client with a balance.
  await page.getByLabel(t.clients.search.label).fill("");
  await page.getByRole("button", { name: t.clients.filters.owes }).click();
  await expect(page.getByRole("link", { name: /Salma Adel/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Hoda Said/ })).toHaveCount(0);
});
