import { expect, test } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { projectLocale } from "./support/app";

/** Issue #511: a select inside a dialog opens above the dialog and a mouse click picks its option. */
test("a select inside the add-item dialog opens above it and a mouse click picks an option", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(120_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();

  await page.goto(`${prefix}/stock`);
  await page.getByRole("button", { name: t.stock.empty.action }).click();
  const dialog = page.getByRole("dialog");
  const kind = dialog.getByRole("combobox").first();
  await kind.click();

  // The option must be the topmost element at its position; a menu layered under the dialog fails this click.
  await page.getByRole("option", { name: t.stock.add.kinds.lining, exact: true }).click();
  await expect(kind).toContainText(t.stock.add.kinds.lining);
  await expect(dialog).toBeVisible();
});
