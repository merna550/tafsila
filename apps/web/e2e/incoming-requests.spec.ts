import { randomInt } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { projectLocale } from "./support/app";
import { signInAsAdmin } from "./support/admin";

/** The seeded pro workshop (supabase/seed.sql): its request link is on and its owner signs in with the shared seed password. */
const PRO_EMAIL = "pro@tafsila.test";

/**
 * Sends a request through the seeded workshop's public link, without a photo.
 *
 * @param page - The page.
 * @param prefix - Language URL prefix.
 * @param labels - The form labels of the page language.
 * @param name - Client name.
 */
async function sendRequest(
  page: Page,
  prefix: string,
  labels: ReturnType<typeof projectLocale>["t"]["publicRequest"]["form"],
  name: string,
): Promise<void> {
  await page.goto(`${prefix}/w/pro-workshop`);
  await page.getByLabel(labels.name, { exact: true }).fill(name);
  await page.getByLabel(labels.phone, { exact: true }).fill(`010${randomInt(10_000_000, 99_999_999)}`);
  await page.getByLabel(labels.piece, { exact: true }).fill("Linen jacket");
  await page.getByRole("button", { name: labels.send }).click();
}

/** Issue #450: a request from the public form reaches the owner, who accepts it into an order and declines another. */
test("a public request is reviewed, accepted into an order, and another one is declined", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(150_000);
  const accepted = `E2E Accept ${randomInt(1_000_000)}`;
  const declined = `E2E Decline ${randomInt(1_000_000)}`;
  await sendRequest(page, prefix, t.publicRequest.form, accepted);
  await expect(page.getByText(t.publicRequest.sent.title)).toBeVisible();
  await sendRequest(page, prefix, t.publicRequest.form, declined);
  await expect(page.getByText(t.publicRequest.sent.title)).toBeVisible();

  await signInAsAdmin(page, t, prefix, PRO_EMAIL);
  await page.goto(`${prefix}/orders`);
  await expect(page.getByTestId("requests-banner")).toBeVisible();
  await expect(page.getByTestId("requests-badge")).toBeVisible();
  await page.getByRole("button", { name: t.requests.review }).click();

  const drawer = page.getByRole("dialog", { name: t.requests.title });
  const cardOf = (name: string) => drawer.getByTestId("request-card").filter({ hasText: name });
  await expect(cardOf(accepted)).toBeVisible();

  // Decline one: it leaves the list.
  await cardOf(declined).getByRole("button", { name: t.requests.card.decline }).click();
  await page
    .getByRole("dialog", { name: /E2E Decline/ })
    .getByRole("button", { name: t.requests.decline.confirm, exact: true })
    .click();
  await expect(cardOf(declined)).toHaveCount(0);

  // Accept the other: price and deposit, submitted with the keyboard, then the order opens at "waiting for deposit".
  await cardOf(accepted).getByRole("button", { name: t.requests.card.accept }).click();
  const dialog = page.getByRole("dialog", { name: t.requests.accept.title });
  await dialog.getByLabel(t.requests.accept.price).fill("1500");
  await dialog.getByLabel(t.requests.accept.deposit).fill("500");
  await dialog.getByLabel(t.requests.accept.deposit).press("Enter");
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  await expect(page.getByText(accepted).first()).toBeVisible();
  await expect(page.getByText(t.orders.stages.waiting_deposit).first()).toBeVisible();
});
