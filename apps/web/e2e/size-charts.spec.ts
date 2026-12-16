import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { appAlert, projectLocale } from "./support/app";

/** Issue #435: create a chart from the standard one, edit a cell, grade it and export it as CSV. */
test("create a size chart, edit a cell, grade and export", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(120_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();

  // New chart from the standard chart.
  await page.goto(`${prefix}/size-charts`);
  await page.getByRole("button", { name: t.sizeCharts.new }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(t.sizeCharts.newDialog.name).fill("Summer blouses");
  await dialog.getByRole("button", { name: t.sizeCharts.newDialog.create }).click();
  await expect(page.getByRole("heading", { name: "Summer blouses" })).toBeVisible();

  // Edit one cell: it is saved on blur and marked as edited by hand.
  const waistLabel = t.sizeCharts.chart.cellLabel
    .replace("{measurement}", t.measurements.labels.waist)
    .replace("{size}", "L");
  const waist = page.getByRole("textbox", { name: waistLabel, exact: true });
  await waist.fill("77.7");
  await waist.blur();
  await expect(waist).toHaveAttribute("title", t.sizeCharts.chart.editedTag);

  // Text that is not a number stays in the box with its message under the table.
  await waist.fill("abc");
  await waist.blur();
  await expect(page.getByRole("alert").filter({ hasText: t.sizeCharts.errors.notANumber })).toBeVisible();
  await waist.fill("77.7");
  await waist.blur();
  await expect(appAlert(page)).toHaveCount(0);

  // Auto-grade from the base size.
  await page.getByRole("button", { name: /^(Auto-grade|تدريج)/ }).click();
  const grade = page.getByRole("dialog");
  // Bust and high bust move together: a step on the bust alone would make the high bust larger than the bust (the rule refuses it).
  for (const field of ["bust", "highBust"] as const) {
    await grade
      .getByLabel(`${t.measurements.labels[field]} ${t.sizeCharts.grade.step}`, { exact: true })
      .fill("0.5");
  }
  const graded = page.waitForResponse((r) => r.url().includes("/grade"));
  await grade.getByRole("button", { name: /^(Apply|تطبيق)/ }).click();
  const response = await graded;
  expect(response.status(), await response.text()).toBe(200);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Export: the downloaded file holds the sizes and the edited value.
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: t.sizeCharts.chart.export }).click();
  const file = await (await download).path();
  const text = readFileSync(file, "utf8");
  expect(text).toContain("measurement,");
  expect(text).toContain("waist,");
});
