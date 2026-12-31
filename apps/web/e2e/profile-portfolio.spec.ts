import { expect, test } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { projectLocale } from "./support/app";
import { jpegWithGps } from "./support/photos";

/** Issue #439: the profile saves and reloads, and a delivered order's photo is picked into the portfolio. */
test("save the profile, then pick a delivered order's photo into the portfolio", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(150_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();

  // The profile: edit the bio and the price range, add a specialty, save, reload.
  await page.goto(`${prefix}/profile`);
  const profile = t.workshopProfile;
  await page.getByRole("button", { name: profile.identity.edit, exact: true }).click();
  await page.getByLabel(profile.about.bio, { exact: true }).fill("Evening wear made to measure");
  await page.getByLabel(profile.about.priceMin, { exact: true }).fill("1500");
  await page.getByLabel(profile.about.priceMax, { exact: true }).fill("9000");
  await page.getByLabel(profile.about.specialtyAdd, { exact: true }).fill("Capes");
  await page.getByRole("button", { name: profile.about.specialtyAddAction, exact: true }).click();
  await page.getByRole("button", { name: profile.save, exact: true }).click();
  await expect(page.getByRole("button", { name: profile.save, exact: true })).toBeDisabled();
  await page.reload();
  await page.getByRole("button", { name: profile.identity.edit, exact: true }).click();
  await expect(page.getByLabel(profile.about.bio, { exact: true })).toHaveValue(
    "Evening wear made to measure",
  );
  await expect(page.getByLabel(profile.about.priceMax, { exact: true })).toHaveValue("9000");
  await expect(page.getByRole("button", { name: "Capes", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // A client and an order with a photo, moved to delivered.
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
  const photo = await jpegWithGps(page, 1200, 900);
  await page
    .getByTestId("order-photo-input")
    .setInputFiles({ name: "dress.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(page.getByTestId("order-photo")).toHaveCount(1);
  await page.getByRole("button", { name: t.orders.detail.changeStage }).click();
  await page.getByRole("radio", { name: t.orders.stages.delivered }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t.orders.stageDialog.confirm.split("{stage}")[0] ?? "" })
    .click();
  await expect(page.getByTestId("stage-date-delivered")).not.toHaveText(t.orders.stageTrack.noDate);

  // Pick the photo: the add button waits for the confirmation.
  await page.goto(`${prefix}/profile`);
  await expect(page.getByTestId("portfolio-item")).toHaveCount(0);
  await page.getByRole("button", { name: profile.portfolio.add, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("checkbox", {
      name: profile.pick.photoAlt.replace("{n}", "1").replace("{title}", "Evening dress"),
    })
    .click();
  const submit = dialog.getByRole("button", { name: /^(Add 1 photo|إضافة صورة)$/ });
  await expect(submit).toBeDisabled();
  await dialog.getByRole("checkbox", { name: profile.pick.confirm }).click();
  await submit.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("portfolio-item")).toHaveCount(1);
  await page.reload();
  await expect(page.getByTestId("portfolio-item")).toHaveCount(1);
});
