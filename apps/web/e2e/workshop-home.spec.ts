import { expect, test, type Locator } from "@playwright/test";
import { newEmail, signUpAndConfirm } from "./support/accounts";
import { projectLocale } from "./support/app";

const CLIENT = "Salma Adel";
const PHONE_TEXT = "010 1234 5678";

/**
 * Reads a locator's text with Arabic-Indic digits and group marks turned into plain digits, so one assertion fits both languages.
 *
 * @param locator - Where to read.
 * @returns The text with Latin digits and without thousands separators.
 */
async function plainText(locator: Locator): Promise<string> {
  const text = (await locator.innerText()).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  return text.replace(/[,٬]/g, "");
}

/** Issue #448: the workshop home shows the same money as the order, the stage count, the late row with its WhatsApp reminder, and its empty state. */
test("workshop home: numbers, stage bar, late reminder, new order and empty state", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(150_000);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();

  // A new workshop: zeros and the first-order hint.
  await page.goto(`${prefix}/home`);
  await expect(page.getByTestId("home-first-visit")).toBeVisible();
  await expect(page.getByTestId("home-appointments")).toContainText(t.workshopHome.appointments.empty);
  await expect(page.getByTestId("home-late")).toContainText(t.workshopHome.late.empty);
  await expect(page.getByRole("link", { name: t.nav.home })).toHaveAttribute("aria-current", "page");

  // A client with a phone and a late order: 800 paid of 3200, due long ago.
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

  // "New order" on the home opens the same dialog as the orders page.
  await page.goto(`${prefix}/home`);
  await page.getByRole("button", { name: t.orders.new }).first().click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("combobox").first().click();
  await page.getByRole("option", { name: CLIENT }).press("Enter");
  await drawer.getByLabel(t.orders.form.title).fill("Evening dress");
  await drawer.getByLabel(t.orders.form.price).fill("3200");
  await drawer.getByLabel(t.orders.form.paid).fill("800");
  await drawer.getByLabel(t.orders.form.dueDate).fill("2020-01-01");
  await drawer.getByRole("button", { name: t.orders.form.save }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);

  // The home equals the order: 800 collected, 2400 owed (all late), one open order waiting for the deposit stage.
  await page.goto(`${prefix}/home`);
  await expect(page.getByTestId("home-first-visit")).toBeHidden();
  expect(await plainText(page.getByTestId("card-collected"))).toContain("800");
  expect(await plainText(page.getByTestId("card-owed"))).toContain("2400");
  await expect(page.getByTestId("card-open")).toContainText("1");
  await expect(page.getByTestId("late-row")).toContainText(CLIENT);
  expect(await plainText(page.getByTestId("late-row"))).toContain("2400");
  const stages = await page.locator('[data-testid^="stage-count-"] strong').allInnerTexts();
  expect(stages.map(Number).reduce((a, b) => a + b, 0)).toBe(1);
  await expect(page.getByTestId("home-chart").getByRole("img")).toBeVisible();

  // The reminder opens the WhatsApp dialog with the remaining amount.
  // On a phone the row is a card (the table copy is hidden), so the button is found in the late card.
  await page.getByTestId("home-late").getByRole("button", { name: t.whatsapp.entry.remind }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: t.whatsapp.dialog.kinds.paymentReminder }).click();
  await expect(dialog.getByTestId("whatsapp-preview")).toContainText(/2,?400|٢٬?٤٠٠/);
  await page.keyboard.press("Escape");

  // The search opens the orders list with the text.
  await page.getByRole("searchbox", { name: t.workshopHome.search }).fill("Evening");
  await page.getByRole("searchbox", { name: t.workshopHome.search }).press("Enter");
  await expect(page).toHaveURL(/\/orders\?view=list&q=Evening$/);
  await expect(page.getByRole("searchbox")).toHaveValue("Evening");
  await expect(page.getByRole("link", { name: "Evening dress" })).toBeVisible();
});
