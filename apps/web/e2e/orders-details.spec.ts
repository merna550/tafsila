import { expect, test } from "@playwright/test";
import { projectLocale } from "./support/app";
import { openSeedClient, saveVersion, startDesign, waitForReport } from "./support/pattern";

/** Issue #433: an order created with a linked pattern opens it, a stage move puts a date on the track, and the list finds it by number and client. */
test("create an order with a linked pattern, move its stage and find it in the list", async ({
  page,
}, testInfo) => {
  const env = projectLocale(testInfo);
  const { prefix, t } = env;
  test.setTimeout(120_000);

  // A client with a measurement set and a saved pattern version to link.
  const clientId = await openSeedClient(page, env);
  const designId = await startDesign(page, env, clientId, "dress");
  await page.getByTestId("view-pattern").click();
  await waitForReport(page);
  await saveVersion(page);

  // New order from the drawer: client, short name, the library pattern, price and deposit.
  await page.goto(`${prefix}/orders`);
  await page.getByRole("button", { name: t.orders.new }).first().click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("combobox").first().click();
  await page.getByRole("option", { name: "Salma Adel" }).press("Enter");
  await drawer.getByLabel(t.orders.form.title).fill("Evening dress");
  await drawer.getByRole("radio", { name: t.orders.form.patternLibrary }).click();
  await drawer.getByRole("combobox", { name: t.orders.form.design }).click();
  await page.getByRole("option").first().press("Enter");
  await drawer.getByRole("combobox", { name: t.orders.form.version }).click();
  await page.getByRole("option").first().press("Enter");
  await drawer.getByLabel(t.orders.form.price).fill("3200");
  await drawer.getByLabel(t.orders.form.paid).fill("800");
  await drawer.getByRole("button", { name: t.orders.form.save }).click();

  // The order page opens the linked pattern.
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("stage-date-waiting_deposit")).not.toHaveText(t.orders.stageTrack.noDate);
  await page.getByRole("link", { name: t.orders.pattern.open }).click();
  await expect(page).toHaveURL(new RegExp(`/designs/${designId}/versions/[0-9a-f-]{36}`));
  await page.goBack();

  // Moving the stage puts a date under the new stage.
  await page.getByRole("button", { name: t.orders.detail.changeStage }).click();
  await page.getByRole("radio", { name: t.orders.stages.sewing }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: t.orders.stageDialog.confirm.split("{stage}")[0] ?? "" })
    .click();
  await expect(page.getByTestId("stage-date-sewing")).not.toHaveText(t.orders.stageTrack.noDate);

  // The list finds the order by number and by client name.
  await page.goto(`${prefix}/orders?view=list`);
  const search = page.getByRole("searchbox");
  await search.fill("1001");
  await expect(page.getByRole("link", { name: "Evening dress" })).toBeVisible();
  await search.fill("Salma");
  await expect(page.getByRole("link", { name: "Evening dress" })).toBeVisible();
  await search.fill("zzz");
  await expect(page.getByText(t.orders.list.none)).toBeVisible();
});
