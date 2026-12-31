import { randomInt } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { projectLocale, type Messages } from "./support/app";
import { signInAsAdmin } from "./support/admin";
import { recordPrintAndOpen } from "./support/print-open";
import { sendRequest } from "./support/requests";

/** The seeded workshop week (supabase/seed.sql, issue #456): its request link is on and it has the order "Week abaya" with a linked pattern at the fitting stage. */
const WEEK_EMAIL = "week@tafsila.test";
const WEEK_SLUG = "week-workshop";
const SEEDED_ORDER_ID = "00000000-0000-4000-8000-000000000075";

/**
 * Turns a message template with a `{n}` placeholder into a pattern that matches any number there.
 *
 * @param template - The message, for example "Done: version {n}".
 * @returns A regular expression for the whole text.
 */
function withAnyNumber(template: string): RegExp {
  const escaped = template.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace("\\{n\\}", "\\d+");
  return new RegExp(escaped);
}

/**
 * Reads the first number written in a money text, as whole pounds, whatever the language.
 *
 * @param locator - The element that shows the money (a card).
 * @param t - Messages of the page language, for the way money is written.
 * @returns The pounds.
 */
async function poundsIn(locator: Locator, t: Messages): Promise<number> {
  const plain = (await locator.innerText())
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[,٬\u00a0]/g, "");
  const money = t.orders.money
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace("\\{amount\\}", "(\\d+(?:\\.\\d+)?)");
  const found = new RegExp(money).exec(plain);
  if (!found?.[1]) throw new Error(`No money in "${plain}"`);
  return Number(found[1]);
}

/**
 * The highest report number already issued this year, read from the previous-reports list of the reports screen.
 *
 * @param page - The page.
 * @param prefix - Language URL prefix.
 * @returns The highest sequence, 0 when nothing was issued yet.
 */
async function lastReportNumber(page: Page, prefix: string): Promise<number> {
  await page.goto(`${prefix}/reports`);
  const list = page.getByRole("main").getByTestId("previous-reports");
  await expect(list).toBeVisible();
  const text = (await list.innerText()).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const numbers = [...text.matchAll(/\d{4}\/(\d{3})/g)].map((m) => Number(m[1]));
  return Math.max(0, ...numbers);
}

/**
 * Picks a client in the reports screen with the keyboard.
 *
 * @param page - The page.
 * @param name - The client's name.
 */
async function pickClient(page: Page, name: string): Promise<void> {
  await page.getByRole("main").getByRole("combobox").click();
  await page.getByRole("option", { name }).press("Enter");
}

/** Issue #456: one workshop week on the real API, from a request on the link to the printed statement and the numbers on Home and Payments. */
test.describe("M10 exit: a workshop week", () => {
  test.describe.configure({ retries: 0 });

  test("request, accept, approval, deposit, fitting, delivery, final payment, statement, numbers", async ({
    page,
    browser,
  }, testInfo) => {
    // One journey on one project: the four projects share a database.
    test.skip(testInfo.project.name !== "ar-desktop");
    test.setTimeout(240_000);
    const { locale, prefix, t } = projectLocale(testInfo);
    const client = `Week Client ${randomInt(1_000_000)}`;
    const money = (pounds: number): string =>
      t.orders.money.replace("{amount}", new Intl.NumberFormat(locale).format(pounds));
    const dialogT = t.orders.paymentDialog;
    await recordPrintAndOpen(page);

    // 1. A client sends a request from the public link, signed out.
    await sendRequest(page, { prefix, slug: WEEK_SLUG, labels: t.publicRequest.form, name: client });
    await expect(page.getByText(t.publicRequest.sent.title)).toBeVisible();

    // Numbers before the week: Home and Payments cards, and the last statement number.
    await signInAsAdmin(page, t, prefix, WEEK_EMAIL);
    await page.goto(`${prefix}/home`);
    const homeCollected = page.getByTestId("card-collected");
    await expect(homeCollected).toBeVisible();
    const homeBefore = {
      collected: await poundsIn(homeCollected, t),
      owed: await poundsIn(page.getByTestId("card-owed"), t),
    };
    await page.goto(`${prefix}/payments`);
    const main = page.getByRole("main");
    await expect(main.locator('[data-card="collected"]')).toContainText(/\d/);
    const paymentsBefore = {
      collected: await poundsIn(main.locator('[data-card="collected"]'), t),
      owed: await poundsIn(main.locator('[data-card="owed"]'), t),
    };
    const lastNumber = await lastReportNumber(page, prefix);

    // 2. The workshop accepts the request with a price (no deposit yet): an order waiting for the deposit.
    await page.goto(`${prefix}/orders`);
    await page.getByRole("button", { name: t.requests.review }).click();
    const drawer = page.getByRole("dialog", { name: t.requests.title });
    await drawer
      .getByTestId("request-card")
      .filter({ hasText: client })
      .getByRole("button", { name: t.requests.card.accept })
      .click();
    const accept = page.getByRole("dialog", { name: t.requests.accept.title });
    await accept.getByLabel(t.requests.accept.price).fill("3200");
    await accept.getByLabel(t.requests.accept.price).press("Enter");
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
    const orderUrl = page.url();
    await expect(page.getByText(t.orders.stages.waiting_deposit).first()).toBeVisible();

    // 3. Approval: make the link, the client opens it signed out, leaves a note and approves.
    await page.goto(`${orderUrl}/approval`);
    await page.getByRole("button", { name: t.orderApproval.actions.sendLink }).click();
    const link = await page.getByLabel(t.orderApproval.link.urlLabel).inputValue();
    const token = link.split("/a/")[1] ?? "";
    expect(token).toHaveLength(22);
    const stranger = await browser.newContext({ locale: testInfo.project.use.locale });
    const clientPage = await stranger.newPage();
    await clientPage.goto(`${prefix}/a/${token}`);
    await clientPage.getByRole("button", { name: t.clientApproval.note.open }).click();
    await clientPage.getByLabel(t.clientApproval.note.label).fill("Please keep the sleeves wide");
    await clientPage.getByRole("button", { name: t.clientApproval.note.send }).click();
    await expect(clientPage.getByText(t.clientApproval.note.thanks)).toBeVisible();
    await clientPage.getByRole("button", { name: t.clientApproval.approve }).click();
    await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText(t.clientApproval.approved.title);
    await stranger.close();
    await page.reload();
    await expect(
      page.locator("header").getByText(t.orderApproval.status.approved, { exact: true }),
    ).toBeVisible();

    // 4. Deposit of 800 by InstaPay, recorded from the order.
    await page.goto(orderUrl);
    await page.getByRole("button", { name: t.orders.account.record }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(dialogT.amount).fill("800");
    await dialog.getByRole("combobox", { name: dialogT.method }).click();
    await page.getByRole("option", { name: dialogT.methods.instapay }).press("Enter");
    await dialog.getByLabel(dialogT.amount).press("Enter");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("main")).toContainText(money(2400));

    // 5. Fitting on the seeded order with a linked pattern: waist taken in by 2 cm makes the next version.
    await page.goto(`${prefix}/orders/${SEEDED_ORDER_ID}/fitting`);
    await page.getByRole("combobox", { name: t.fitting.rows.addLabel }).click();
    await page.getByRole("option", { name: t.measurements.labels.waist }).press("Enter");
    const waist = t.measurements.labels.waist;
    for (let step = 0; step < 4; step += 1) {
      await page.getByRole("button", { name: t.fitting.rows.minus.replace("{name}", waist) }).click();
    }
    await expect(page.getByTestId("fit-value-waist")).toContainText("2");
    await page.getByRole("button", { name: withAnyNumber(t.fitting.actions.apply) }).click();
    await expect(page.getByText(withAnyNumber(t.fitting.toasts.applied)).first()).toBeVisible();

    // 6. Delivery: the new order moves to delivered.
    await page.goto(orderUrl);
    await page.getByRole("button", { name: t.orders.detail.changeStage }).click();
    await page.getByRole("radio", { name: t.orders.stages.delivered }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: t.orders.stageDialog.confirm.split("{stage}")[0] ?? "" })
      .click();
    await expect(page.getByTestId("stage-date-delivered")).not.toHaveText(t.orders.stageTrack.noDate);

    // 7. Final payment from the Payments screen: "full remaining" settles the order.
    await page.goto(`${prefix}/payments`);
    await page.getByRole("button", { name: t.payments.record }).click();
    await dialog.getByRole("combobox", { name: dialogT.order }).click();
    await page.getByRole("option", { name: new RegExp(client) }).press("Enter");
    await dialog.getByRole("button", { name: dialogT.quick.all }).click();
    await expect(dialog.getByLabel(dialogT.amount)).toHaveValue("2400");
    await expect(dialog.getByText(dialogT.paidInFull)).toBeVisible();
    await dialog.getByLabel(dialogT.amount).press("Enter");
    await expect(dialog).toBeHidden();
    await page.goto(orderUrl);
    await expect(page.getByRole("main")).toContainText(money(0));

    // 8. The client statement: printed with the next number, then sent on WhatsApp with the one after.
    await page.goto(`${prefix}/reports`);
    await pickClient(page, client);
    await main.locator('[data-action="preview"]').click();
    const sheet = main.getByTestId("report-sheet");
    await expect(sheet.locator('[data-total="paid"]')).toContainText(money(3200));
    await expect(sheet.locator('[data-total="remaining"]')).toContainText(money(0));
    await main.locator('[data-action="print"]').click();
    await expect(page).toHaveURL(/\/reports\/[0-9a-f-]{36}\/print\?auto=1$/);
    const issued = String(lastNumber + 1).padStart(3, "0");
    await expect(page.getByTestId("report-number")).toContainText(new RegExp(`\\d{4}/${issued}`));
    await expect.poll(() => page.evaluate(() => window.__printCount)).toBeGreaterThan(0);

    await page.goto(`${prefix}/reports`);
    await pickClient(page, client);
    await main.locator('[data-action="whatsapp"]').click();
    await expect.poll(() => page.evaluate(() => window.__opened?.length ?? 0)).toBe(1);
    const opened = await page.evaluate(() => window.__opened?.[0] ?? "");
    expect(opened).toContain("wa.me");
    expect(decodeURIComponent(opened)).toMatch(
      new RegExp(`\\d{4}/${String(lastNumber + 2).padStart(3, "0")}`),
    );

    // 9. The numbers: 3200 collected by this order, nothing more owed than before (read again until the cards have loaded).
    await page.goto(`${prefix}/home`);
    await expect.poll(() => poundsIn(homeCollected, t).catch(() => -1)).toBe(homeBefore.collected + 3200);
    await expect.poll(() => poundsIn(page.getByTestId("card-owed"), t).catch(() => -1)).toBe(homeBefore.owed);
    await page.goto(`${prefix}/payments`);
    const collected = main.locator('[data-card="collected"]');
    const owed = main.locator('[data-card="owed"]');
    await expect.poll(() => poundsIn(collected, t).catch(() => -1)).toBe(paymentsBefore.collected + 3200);
    await expect.poll(() => poundsIn(owed, t).catch(() => -1)).toBe(paymentsBefore.owed);
  });
});
