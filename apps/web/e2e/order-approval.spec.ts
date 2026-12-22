import { expect, test, type Page } from "@playwright/test";
import { attachApprovalMock, newApprovalMock, ORDER_ID, type ApprovalMock } from "./support/approval-mock";
import { projectLocale } from "./support/app";

/** Issue #452: the client approval screen on the dev route. The API is one stateful mock shared by the workshop page and the client's page, so the flow needs no sign-in or database. */

/**
 * Opens the approval screen of the sample order.
 *
 * @param page - The workshop page.
 * @param prefix - The language prefix of the URL.
 */
async function openScreen(page: Page, prefix: string): Promise<void> {
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/approval`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Heba El-Sayed");
}

/**
 * The token inside the link field that the screen shows once.
 *
 * @param page - The workshop page.
 * @param label - The field's accessible name.
 * @returns The token.
 */
async function shownToken(page: Page, label: string): Promise<string> {
  const url = await page.getByLabel(label).inputValue();
  return url.split("/a/")[1] ?? "";
}

test("send the link, the client opens, notes and approves, and the workshop sees every step", async ({
  page,
  browser,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  const mock = newApprovalMock();
  await attachApprovalMock(page.context(), mock);
  const sent: string[] = [];
  page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));
  await openScreen(page, prefix);

  // No link yet: send it. The URL is shown once, in the card, and not in the address bar.
  await expect(page.getByText(t.orderApproval.empty.title)).toBeVisible();
  await page.getByRole("button", { name: t.orderApproval.actions.sendLink }).click();
  const token = await shownToken(page, t.orderApproval.link.urlLabel);
  expect(token).toHaveLength(22);
  await expect(page.getByText(t.orderApproval.timeline.sent, { exact: true })).toBeVisible();
  await expect(page.getByText(t.orderApproval.status.sent)).toBeVisible();

  // The client opens it in her own browser context, leaves a note and approves.
  const client = await browser.newContext({ locale: testInfo.project.use.locale });
  await attachApprovalMock(client, mock);
  const clientPage = await client.newPage();
  await clientPage.goto(`${prefix}/a/${token}`);
  await clientPage.getByRole("button", { name: t.clientApproval.note.open }).click();
  await clientPage.getByLabel(t.clientApproval.note.label).fill("Shorter by 5 cm");
  await clientPage.getByRole("button", { name: t.clientApproval.note.send }).click();
  await expect(clientPage.getByText(t.clientApproval.note.thanks)).toBeVisible();
  await clientPage.getByRole("button", { name: t.clientApproval.approve }).click();
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText(t.clientApproval.approved.title);
  await client.close();

  // The workshop sees opened, the note's text and approved, and the status is approved.
  await page.reload();
  await expect(page.getByText(t.orderApproval.timeline.opened, { exact: true })).toBeVisible();
  await expect(page.getByText("Shorter by 5 cm")).toBeVisible();
  await expect(
    page.locator("ol").getByText(t.orderApproval.timeline.approved, { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator("header").getByText(t.orderApproval.status.approved, { exact: true }),
  ).toBeVisible();
  expect(mock.order.stage).toBe("measuring");

  // The board and the order page show "approved".
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}`);
  await expect(page.getByText(t.orderApproval.pill.approved, { exact: true })).toBeVisible();

  // The token was never in the address bar, in storage, or in any request the workshop page made.
  expect(page.url()).not.toContain(token);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(token);
  expect(sent.some((entry) => entry.includes(token))).toBe(false);
});

test("a change after approval asks for a reason, shows the difference and makes a new link", async ({
  page,
  browser,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  const mock = newApprovalMock();
  await attachApprovalMock(page.context(), mock);
  await openScreen(page, prefix);
  await page.getByRole("button", { name: t.orderApproval.actions.sendLink }).click();
  const oldToken = await shownToken(page, t.orderApproval.link.urlLabel);
  await page.getByRole("button", { name: t.orderApproval.link.done }).click();
  const client = await browser.newContext({ locale: testInfo.project.use.locale });
  await attachApprovalMock(client, mock);
  const clientPage = await client.newPage();
  await clientPage.goto(`${prefix}/a/${oldToken}`);
  await clientPage.getByRole("button", { name: t.clientApproval.approve }).click();
  await expect(clientPage.getByRole("heading", { level: 1 })).toHaveText(t.clientApproval.approved.title);
  await page.reload();

  // "Edit specs" now opens the change request: nothing to confirm until a field changes and a reason is written.
  await page.getByRole("button", { name: t.orderApproval.actions.editSpecs }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: t.orderApproval.change.confirm })).toBeDisabled();
  await dialog.getByLabel(t.orderApproval.change.price).fill("3000");
  await dialog.getByLabel(t.orderApproval.change.due).fill("2027-02-10");
  await expect(dialog.getByText(t.orderApproval.change.diffTitle)).toBeVisible();
  await dialog.getByRole("button", { name: t.orderApproval.change.confirm }).click();
  await expect(dialog.getByText(t.orderApproval.change.reasonRequired)).toBeVisible();
  expect(mock.changeRequests).toHaveLength(0);

  await dialog.getByLabel(t.orderApproval.change.reason).fill("She wants a longer sleeve");
  await dialog.getByRole("button", { name: t.orderApproval.change.confirm }).click();
  const newToken = await shownToken(page, t.orderApproval.link.urlLabel);
  expect(newToken).not.toBe(oldToken);
  expect(mock.changeRequests).toEqual([
    { reason: "She wants a longer sleeve", changes: { pricePiastres: 300000, dueDate: "2027-02-10" } },
  ]);
  await dialog.getByRole("button", { name: t.orderApproval.link.done }).click();

  // The old link no longer works, the status is back to waiting, and the change request is in the timeline.
  await clientPage.reload();
  await expect(clientPage.getByText(t.clientApproval.invalid.title)).toBeVisible();
  await client.close();
  await expect(page.getByText(t.orderApproval.status.sent)).toBeVisible();
  await expect(page.getByText(t.orderApproval.timeline.change, { exact: true })).toBeVisible();
  await expect(page.getByText(t.orderApproval.timeline.waiting, { exact: true })).toBeVisible();
});

test("links switched off show their own state instead of a broken button", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  const mock: ApprovalMock = { ...newApprovalMock(), linksOff: true };
  await attachApprovalMock(page.context(), mock);
  await openScreen(page, prefix);
  await page.getByRole("button", { name: t.orderApproval.actions.sendLink }).click();
  await expect(page.getByText(t.orderApproval.empty.off.title)).toBeVisible();
});
