import { expect, test } from "@playwright/test";
import { projectLocale } from "./support/app";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { capturedUploads, jpegWithGps, spyOnUploads } from "./support/photos";

/** Issue #436: a photo added on the order page is scaled to 1600 px, shows in the strip, and goes away when removed. */
test("add a photo to an order, see it scaled in the strip, then remove it", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(120_000);
  await spyOnUploads(page);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();

  // A client and an order for her.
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

  // The strip starts empty; a big phone photo is added.
  await expect(page.getByText(t.orders.photos.empty)).toBeVisible();
  const photo = await jpegWithGps(page, 3000, 2000);
  await page
    .getByTestId("order-photo-input")
    .setInputFiles({ name: "model.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(page.getByTestId("order-photo")).toHaveCount(1);
  const [upload] = await capturedUploads(page);
  expect(Math.max(upload!.width, upload!.height)).toBeLessThanOrEqual(1600);

  // The photo is still there after a reload (it was stored, not only shown), then it is removed.
  await page.reload();
  await expect(page.getByTestId("order-photo")).toHaveCount(1);
  await page.getByRole("button", { name: t.orders.photos.remove.replace("{n}", "1") }).click();
  await expect(page.getByTestId("order-photo")).toHaveCount(0);
  await expect(page.getByText(t.orders.photos.empty)).toBeVisible();
});
