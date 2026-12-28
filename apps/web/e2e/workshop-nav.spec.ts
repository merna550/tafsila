import { expect, test } from "@playwright/test";
import { projectLocale } from "./support/app";
import { signInAsAdmin } from "./support/admin";

/** Issue #534: the sidebar has no incoming-requests entry, and switching section fades the content in unless motion is reduced. */
test("sidebar lists Orders but not Requests, and switching section fades the content", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  await signInAsAdmin(page, t, prefix, "pro@tafsila.test");
  await page.goto(`${prefix}/orders`);
  const nav = page.getByRole("navigation", { name: t.nav.label });
  await expect(nav.getByRole("link", { name: t.nav.orders })).toBeVisible();
  await expect(nav.getByRole("link", { name: "الطلبات الواردة", exact: true })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Requests", exact: true })).toHaveCount(0);
  await expect(page.getByTestId("section-content")).not.toHaveClass(/animate-fade-in/);

  await nav.getByRole("link", { name: t.nav.clients }).click();
  await expect(page.getByTestId("section-content")).toHaveClass(/animate-fade-in/);
  await nav.getByRole("link", { name: t.nav.orders }).click();
  await expect(page.getByTestId("section-content")).toHaveClass(/animate-fade-in/);
});

test("reduced motion removes the section fade", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signInAsAdmin(page, t, prefix, "pro@tafsila.test");
  await page.goto(`${prefix}/orders`);
  const nav = page.getByRole("navigation", { name: t.nav.label });
  await nav.getByRole("link", { name: t.nav.clients }).click();
  const content = page.getByTestId("section-content");
  await expect(content).toHaveClass(/animate-fade-in/);
  await expect(content).toHaveCSS("animation-name", "none");
});
