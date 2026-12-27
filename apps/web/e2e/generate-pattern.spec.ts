import { expect, test, type Page } from "@playwright/test";
import { projectLocale } from "./support/app";
import { openSeedClient, saveVersion, startDesign, waitForReport } from "./support/pattern";

/** Where a test runs: the language prefix and its messages. */
type Env = ReturnType<typeof projectLocale>;

/**
 * Adds a measurement set from a standard size to a client.
 *
 * @param page - The page.
 * @param env - Language prefix and messages.
 * @param clientId - The client.
 * @param set - Label of the set and the standard size to start from.
 */
async function addSet(
  page: Page,
  env: Env,
  clientId: string,
  set: { readonly label: string; readonly size: string },
): Promise<void> {
  const { prefix, t } = env;
  await page.goto(`${prefix}/clients/${clientId}/measurements/new`);
  await page.getByLabel(t.measurements.setLabel.label).fill(set.label);
  await page.getByRole("radio", { name: set.size, exact: true }).click();
  await page.getByRole("button", { name: t.measurements.save.submit }).click();
  await expect(page).toHaveURL(/\/clients\/[0-9a-f-]{36}$/);
}

/**
 * Opens the "pattern with these measurements" dialog on the set with this label.
 *
 * @param page - The page.
 * @param env - Language prefix and messages.
 * @param clientId - The client.
 * @param label - Label of the set.
 */
async function openDialogOn(page: Page, env: Env, clientId: string, label: string): Promise<void> {
  const { prefix, t } = env;
  await page.goto(`${prefix}/clients/${clientId}`);
  await page.getByRole("tab", { name: t.clients.profile.tabs.measurements }).click();
  await page
    .getByRole("listitem")
    .filter({ hasText: label })
    .getByRole("button", { name: t.generatePattern.action })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

/** FR-WS-03, FR-MEAS-06: from an older set, choose a pattern saved with the newest set and open it with the older one. */
test("generate from an older set: the page opens with that set and the chosen ease, then saves a new version", async ({
  page,
}, testInfo) => {
  const env = projectLocale(testInfo);
  const { prefix, t } = env;
  const clientId = await openSeedClient(page, env);
  await addSet(page, env, clientId, { label: "Size L", size: "L" });
  const designId = await startDesign(page, env, clientId, "dress");
  await page.goto(`${prefix}/designs/${designId}/pattern?clientId=${clientId}`);
  await waitForReport(page);
  expect(await saveVersion(page)).toBe(1);

  await openDialogOn(page, env, clientId, "Size M");
  const dialog = page.getByRole("dialog");
  const submit = dialog.getByRole("button", { name: t.generatePattern.submit });
  await expect(submit).toBeDisabled();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

  await dialog.getByRole("radio").first().click();
  await expect(submit).toBeEnabled();
  await dialog
    .getByRole("group", { name: t.patternOptions.ease.title })
    .getByRole("button", { name: t.patternOptions.ease.profiles.loose, exact: true })
    .click();
  await expect(dialog.getByTestId("pattern-thumbnail")).toBeVisible({ timeout: 30_000 });
  await submit.click();

  await expect(page).toHaveURL(
    new RegExp(`/designs/${designId}/pattern\\?clientId=${clientId}&setId=[0-9a-f-]{36}&ease=loose`),
  );
  const setId = new URL(page.url()).searchParams.get("setId");
  expect(setId).not.toBeNull();
  expect(await waitForReport(page)).toBe("unsaved");
  await page.getByRole("tab", { name: t.patternPage.tabs.options }).click();
  await expect(page.getByLabel(t.patternOptions.pick.set)).toContainText("Size M");

  expect(await saveVersion(page)).toBe(2);
  await page.reload();
  await expect(page.getByTestId("save-status")).toHaveAttribute("data-kind", "saved", { timeout: 30_000 });
  await expect(page.getByTestId("version-badge")).toContainText("2");
  expect(new URL(page.url()).searchParams.get("setId")).toBeNull();
});

/** An empty library leads to "new pattern" for her; Escape closes the dialog and gives focus back to the button. */
test("an empty library offers a new pattern for her, and Escape returns focus", async ({
  page,
}, testInfo) => {
  const env = projectLocale(testInfo);
  const { t } = env;
  const clientId = await openSeedClient(page, env);
  await openDialogOn(page, env, clientId, "Size M");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(t.generatePattern.design.empty.title)).toBeVisible();
  await expect(dialog.getByRole("link", { name: t.designs.new })).toHaveAttribute(
    "href",
    new RegExp(`/designs/new\\?clientId=${clientId}`),
  );
  await expect(dialog.getByRole("button", { name: t.generatePattern.submit })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: t.generatePattern.action })).toBeFocused();
});

/** A set that is not the client's is ignored: her newest set is used and the page says so. */
test("a set id that is not in her list is ignored with a notice", async ({ page }, testInfo) => {
  const env = projectLocale(testInfo);
  const { prefix, t } = env;
  const clientId = await openSeedClient(page, env);
  const designId = await startDesign(page, env, clientId, "dress");
  const stranger = "00000000-0000-4000-8000-0000000000aa";
  await page.goto(`${prefix}/designs/${designId}/pattern?clientId=${clientId}&setId=${stranger}`);
  await expect(page.getByText(t.patternPage.request.setNotFound)).toBeVisible({ timeout: 30_000 });
  await waitForReport(page);
  await page.getByRole("tab", { name: t.patternPage.tabs.options }).click();
  await expect(page.getByLabel(t.patternOptions.pick.set)).toContainText("Size M");
});
