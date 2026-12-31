import { expect, test } from "@playwright/test";
import { projectLocale } from "./support/app";
import { newEmail, signUpAndConfirm } from "./support/accounts";

/** The category step creates a design and opens the editor frame; the open section survives a reload (issue #244). */
test("choose a category from a client's profile, open the editor and keep the section on reload", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await page.goto(`${prefix}/clients`);
  await page.getByRole("button", { name: t.clients.empty.action }).click();
  await page.getByLabel(t.clients.form.name, { exact: true }).fill("Salma Adel");
  await page.getByRole("button", { name: t.clients.form.save }).click();
  await expect(page).toHaveURL(/\/clients\/([0-9a-f-]{36})$/);
  const clientId = page.url().split("/").pop()!;

  await page.goto(`${prefix}/designs/new?clientId=${clientId}`);
  await expect(page.getByText(t.designPicker.forClient.replace("{name}", "Salma Adel"))).toBeVisible();
  await page.getByRole("radio", { name: t.designPicker.category.dress }).click();
  await expect(page).toHaveURL(new RegExp(`/designs/[0-9a-f-]{36}\\?clientId=${clientId}`));
  await expect(page.getByRole("heading", { level: 1, name: t.designPicker.title })).toBeVisible();

  await page.getByRole("button", { name: t.designPicker.sections.sleeve }).click();
  await expect(page).toHaveURL(/section=sleeve/);
  await page.reload();
  await expect(page.getByRole("button", { name: t.designPicker.sections.sleeve })).toHaveAttribute(
    "aria-current",
    "step",
  );
  await expect(page.getByRole("heading", { level: 2, name: t.designPicker.sections.sleeve })).toBeVisible();

  await page.getByRole("button", { name: t.designPicker.sections.neckline }).click();
  const front = page
    .getByRole("radiogroup", { name: t.designPicker.paths.neckline_front })
    .getByRole("radio", { name: t.designPicker.options.neckline_front.v, exact: true });
  await front.click();
  await expect(front).toBeChecked();
  const depth = page.getByLabel(t.designPicker.overrides.neckline_depthFrontMm);
  await depth.fill("9");
  await expect(depth).toHaveValue("9");
  await depth.fill("99");
  await expect(page.locator("p[role=alert]")).toBeVisible();
});

/** Issues #504 and #543: three entry cards, from scratch is disabled with "soon", the photo path leads to the photo step, and the pages fit a phone. */
test("new pattern: entry cards, disabled scratch card and no horizontal scroll", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  await signUpAndConfirm(page, t, prefix, newEmail());
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await page.goto(`${prefix}/designs/new`);
  await expect(page.getByTestId("workshop-shell")).toBeVisible();
  await expect(
    page.getByRole("radio", { name: new RegExp(t.designPicker.start.scratch.title) }),
  ).toBeDisabled();
  await expect(page.getByText(t.designPicker.start.soon).first()).toBeVisible();
  await expect(
    page.getByRole("radio", { name: new RegExp(t.designPicker.start.library.title) }),
  ).toBeEnabled();
  await expect(page.getByText(t.designPicker.start.filePanel.dropTitle).first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/designs", "/designs/new"]) {
    await page.goto(`${prefix}${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(fits).toBe(true);
  }
  await page.goto(`${prefix}/designs/new`);
  await page.getByRole("link", { name: t.designPicker.start.filePanel.choose }).click();
  await expect(page).toHaveURL(new RegExp(`${prefix}/designs/new/photos$`));
});
