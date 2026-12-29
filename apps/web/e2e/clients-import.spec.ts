import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import type arMessages from "../messages/ar.json";
import { confirmLinkFor } from "./support/mailbox";

/**
 * Reads the Arabic messages with fs: native ESM in Playwright rejects bare JSON imports.
 *
 * @returns The parsed messages.
 */
function loadArabic(): typeof arMessages {
  return JSON.parse(
    readFileSync(new URL("../messages/ar.json", import.meta.url), "utf8"),
  ) as typeof arMessages;
}

const t = loadArabic();
const PASSWORD = "password-one-1";
const CSV = "الاسم,الهاتف\nمنى أحمد,010 1234 5678\nهبة سمير,011 1234 5678\nنورا علي,010 9999 0001\n";

/**
 * Creates a fresh confirmed account, skips the verify-phone screen (#26) and lands on the home.
 *
 * @param page - The page.
 */
async function signUpFreshUser(page: Page): Promise<void> {
  const email = `e2e-import-${randomUUID()}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel(t.auth.fields.email).fill(email);
  await page.getByLabel(t.auth.fields.password, { exact: true }).fill(PASSWORD);
  await page.getByLabel(t.auth.fields.confirmPassword).fill(PASSWORD);
  await page.getByRole("button", { name: t.auth.signUp.submit }).click();
  await expect(page.getByRole("heading", { name: t.auth.checkEmail.title })).toBeVisible();
  await page.goto(await confirmLinkFor(email, "تأكيد"));
  // A new account goes to the verify-phone screen first; it is skippable, and these tests do not need a phone.
  await expect(page).toHaveURL(/\/verify\?next=/);
  await page.getByRole("link", { name: t.phoneVerification.back }).click();
  await expect(page).toHaveURL(/\/home/);
}

/**
 * Opens the import dialog on /clients.
 *
 * @param page - The page.
 */
async function openImport(page: Page): Promise<void> {
  await page.goto("/clients");
  await page.getByRole("button", { name: t.clients.import.open }).click();
}

test.describe("client import", () => {
  test("import a CSV, then the same file again shows the clients as already added", async ({
    page,
  }, testInfo) => {
    // One full run in Arabic; the mail subject used to confirm the account is Arabic.
    test.skip(testInfo.project.name !== "ar-desktop");
    await signUpFreshUser(page);
    await openImport(page);
    await page.getByRole("tab", { name: t.clients.import.tabs.file }).click();
    await page.getByLabel(t.clients.import.file, { exact: true }).setInputFiles({
      name: "clients.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(CSV),
    });
    // The dialog is narrow, so the rows show as cards; the table copy is hidden.
    await expect(page.getByText("منى أحمد").filter({ visible: true })).toBeVisible();
    await page.getByRole("button", { name: "استيراد 3", exact: false }).click();
    await expect(page.getByText("تمت إضافة 3 وتخطي 0").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /منى أحمد/ })).toBeVisible();

    await openImport(page);
    await page.getByRole("tab", { name: t.clients.import.tabs.file }).click();
    await page.getByLabel(t.clients.import.file, { exact: true }).setInputFiles({
      name: "clients.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(`${CSV}سلمى,01212345678\n`),
    });
    await expect(page.getByText(t.clients.import.status.phone_taken).filter({ visible: true })).toHaveCount(
      3,
    );
    await expect(page.getByText("تم اختيار 1")).toBeVisible();
  });

  test("the contacts tab explains the missing picker, and works when the browser has it", async ({
    page,
  }, testInfo) => {
    // One full run in Arabic; the mail subject used to confirm the account is Arabic.
    test.skip(testInfo.project.name !== "ar-desktop");
    await signUpFreshUser(page);
    await openImport(page);
    await page.getByRole("tab", { name: t.clients.import.tabs.contacts }).click();
    await expect(page.getByText(t.clients.import.noContacts)).toBeVisible();

    await page.addInitScript(() => {
      Object.assign(window, { ContactsManager: class {} });
      Object.assign(navigator, {
        contacts: {
          select: () =>
            Promise.resolve([
              { name: ["ليلى"], tel: ["01012340001"] },
              { name: ["دعاء"], tel: ["01112340002"] },
            ]),
        },
      });
    });
    await openImport(page);
    await page.getByRole("button", { name: t.clients.import.pickContacts }).click();
    await expect(page.getByText("ليلى").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("تم اختيار 2")).toBeVisible();
  });
});
