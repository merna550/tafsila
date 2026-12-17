import { expect, test, type Page } from "@playwright/test";
import { projectLocale } from "./support/app";

/** A well-formed token (22 base64url characters); the API is mocked, so it needs no database. */
const TOKEN = "AbCdEfGhIjKlMnOpQrStUv";

/** The spec the mocked API returns. */
const SPEC = {
  workshopName: "ورشة سلمى",
  status: "opened",
  photoUrl: null,
  snapshot: {
    title: "فستان سهرة",
    garmentType: null,
    fabricNote: "ساتان أسود",
    liningNote: null,
    measurementsOn: "2027-01-05",
    pricePiastres: 250000,
    depositPiastres: 100000,
    dueDate: "2027-02-01",
  },
};

/**
 * Answers the three public approval calls with the spec; the steps return the new status and are counted.
 *
 * @param page - The page.
 * @returns The bodies of the steps the page sent.
 */
async function mockApi(page: Page): Promise<{ approve: number; notes: string[] }> {
  const seen = { approve: 0, notes: [] as string[] };
  await page.route("**/api/public/approvals/**", async (route) => {
    const url = route.request().url();
    if (url.endsWith("/approve")) {
      seen.approve += 1;
      return route.fulfill({ status: 200, json: { status: "approved" } });
    }
    if (url.endsWith("/note")) {
      seen.notes.push((route.request().postDataJSON() as { text: string }).text);
      return route.fulfill({ status: 200, json: { status: "noted" } });
    }
    return route.fulfill({ status: 200, json: SPEC });
  });
  return seen;
}

test("a client reads the spec, leaves a note and approves, with no account", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  const seen = await mockApi(page);
  const response = await page.goto(`${prefix}/a/${TOKEN}`);
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.clientApproval.title);
  await expect(page.getByText("ساتان أسود")).toBeVisible();
  await expect(page.getByText(t.clientApproval.caution)).toBeVisible();

  await page.getByRole("button", { name: t.clientApproval.note.open }).click();
  await page.getByLabel(t.clientApproval.note.label).fill("الطول أقصر شوية");
  await page.getByRole("button", { name: t.clientApproval.note.send }).click();
  await expect(page.getByText(t.clientApproval.note.thanks)).toBeVisible();
  expect(seen.notes).toEqual(["الطول أقصر شوية"]);

  await page.getByRole("button", { name: t.clientApproval.approve }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.clientApproval.approved.title);
  await expect(page.getByRole("button", { name: t.clientApproval.approve })).toHaveCount(0);
  expect(seen.approve).toBe(1);
});

test("a link that is wrong, expired or replaced says it no longer works, and the page is not indexed", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  await page.route("**/api/public/approvals/**", (route) =>
    route.fulfill({
      status: 404,
      json: { code: "NOT_FOUND", message_ar: "غير موجود", message_en: "Not found", request_id: "r1" },
    }),
  );
  await page.goto(`${prefix}/a/${TOKEN}`);
  await expect(page.getByText(t.clientApproval.invalid.title)).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.goto(`${prefix}/a/not-a-token`);
  await expect(page.getByText(t.clientApproval.invalid.title)).toBeVisible();
});
