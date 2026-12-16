import { expect, test } from "@playwright/test";
import { projectLocale } from "./support/app";
import { openSeedClient } from "./support/pattern";

/** Issue #443: a new order takes a ready size from a workshop chart with one value changed; a rule error shows under the field and the order links the created set. */
test("create an order from a chart size with one changed value", async ({ page }, testInfo) => {
  const env = projectLocale(testInfo);
  const { prefix, t } = env;
  test.setTimeout(120_000);

  // A client, and a chart made from the standard chart.
  await openSeedClient(page, env);
  await page.goto(`${prefix}/size-charts`);
  await page.getByRole("button", { name: t.sizeCharts.new }).first().click();
  await page.getByRole("dialog").getByLabel(t.sizeCharts.newDialog.name).fill("Summer blouses");
  await page.getByRole("dialog").getByRole("button", { name: t.sizeCharts.newDialog.create }).click();
  await expect(page.getByRole("heading", { name: "Summer blouses" })).toBeVisible();

  // New order: the ready-size choice with the chart, a size and one measurement.
  await page.goto(`${prefix}/orders`);
  await page.getByRole("button", { name: t.orders.new }).first().click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("combobox").first().click();
  await page.getByRole("option", { name: "Salma Adel" }).press("Enter");
  await drawer.getByLabel(t.orders.form.title).fill("Evening dress");
  await drawer.getByRole("radio", { name: t.orders.form.measurementsFromChart }).click();
  await drawer.getByRole("combobox", { name: t.orders.form.chart }).click();
  await page.getByRole("option", { name: "Summer blouses" }).press("Enter");
  await drawer.getByRole("combobox", { name: t.orders.form.chartSize, exact: true }).click();
  await page.getByRole("option", { name: "M", exact: true }).press("Enter");
  await drawer.getByRole("combobox", { name: t.orders.form.overrideField }).click();
  await page.getByRole("option", { name: t.measurements.labels.waistToKnee, exact: true }).press("Enter");

  // A knee length longer than the floor length breaks an engine rule: the message shows under the box and nothing is created.
  const value = drawer.getByLabel(t.orders.form.overrideValue.replace("{unit}", t.measurements.unit));
  await value.fill("150");
  await drawer.getByRole("button", { name: t.orders.form.save }).click();
  await expect(drawer.locator('[id$="-error"]')).toBeVisible();
  await expect(page).toHaveURL(/\/orders$/);

  // A valid change on the length: the order is created and links the new set.
  await drawer.getByRole("combobox", { name: t.orders.form.overrideField }).click();
  await page.getByRole("option", { name: t.measurements.labels.waistToFloor, exact: true }).press("Enter");
  await value.fill("105");
  await drawer.getByRole("button", { name: t.orders.form.save }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);

  // The set the order uses is the chart row with the changed length, labelled by chart and size.
  await page.getByRole("link", { name: t.orders.clientCard.measurementsOn.split(" (")[0]! }).click();
  await expect(page).toHaveURL(/\/measurements\/[0-9a-f-]{36}$/);
  await expect(page.getByLabel(t.measurements.setLabel.label)).toHaveValue("Summer blouses · M");
});
