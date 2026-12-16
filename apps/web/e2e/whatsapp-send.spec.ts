import { expect, test } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { projectLocale } from "./support/app";

const CLIENT = "Salma Adel";
const PHONE_TEXT = "010 1234 5678";
const PHONE_LINK = "201012345678";

/** Issue #434: from an order page the workshop writes a payment reminder, edits it, copies it and opens the wa.me link; the link carries the edited text. */
test("send a payment reminder from an order page through a wa.me link", async ({
  page,
  context,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(120_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  // window.open is replaced so the test reads the link without loading wa.me.
  await page.addInitScript(() => {
    (window as unknown as { opened: string[] }).opened = [];
    window.open = (url) => {
      (window as unknown as { opened: string[] }).opened.push(String(url));
      return null;
    };
  });

  // A client with a phone (imported from a CSV file) and an order with 800 paid of 3200.
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await page.goto(`${prefix}/clients`);
  await page.getByRole("button", { name: t.clients.import.open }).click();
  await page.getByRole("tab", { name: t.clients.import.tabs.file }).click();
  await page.getByLabel(t.clients.import.file, { exact: true }).setInputFiles({
    name: "clients.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(`name,phone\n${CLIENT},${PHONE_TEXT}\n`),
  });
  await page.getByRole("button", { name: t.clients.import.confirm.replace("{count}", "1") }).click();
  await expect(page.getByRole("link", { name: CLIENT })).toBeVisible();

  await page.goto(`${prefix}/orders`);
  await page.getByRole("button", { name: t.orders.new }).first().click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("combobox").first().click();
  await page.getByRole("option", { name: CLIENT }).press("Enter");
  await drawer.getByLabel(t.orders.form.title).fill("Evening dress");
  await drawer.getByLabel(t.orders.form.price).fill("3200");
  await drawer.getByLabel(t.orders.form.paid).fill("800");
  await drawer.getByRole("button", { name: t.orders.form.save }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);

  // The dialog starts on the stage update, with the client's first name and the piece.
  await page.getByRole("button", { name: t.whatsapp.entry.sendUpdate }).click();
  const dialog = page.getByRole("dialog");
  const preview = dialog.getByTestId("whatsapp-preview");
  await expect(preview).toContainText("Salma");
  await expect(preview).toContainText("Evening dress");
  await expect(dialog.getByText(`+${PHONE_LINK}`)).toBeVisible();

  // The reminder names what is left (3200 - 800); an edit changes the preview, copy and the link.
  await dialog.getByRole("button", { name: t.whatsapp.dialog.kinds.paymentReminder }).click();
  await expect(preview).toContainText("2,400");
  await dialog.getByLabel(t.whatsapp.dialog.textLabel).fill("Edited reminder text");
  await expect(preview).toHaveText("Edited reminder text");
  await dialog.getByRole("button", { name: t.whatsapp.dialog.copy }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Edited reminder text");

  await dialog.getByRole("button", { name: t.whatsapp.dialog.open }).click();
  await expect(dialog).toBeHidden();
  const opened = await page.evaluate(() => (window as unknown as { opened: string[] }).opened);
  expect(opened).toEqual([`https://wa.me/${PHONE_LINK}?text=${encodeURIComponent("Edited reminder text")}`]);
});
