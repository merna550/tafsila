import { expect, test } from "@playwright/test";
import { projectLocale } from "./support/app";
import { jpegWithGps } from "./support/photos";

/** Issue #441: a client without an account opens the seeded workshop's link, is told what is missing, and sends a request with one photo. */
test("a client sends a request with a photo through the public link, no account", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  test.setTimeout(90_000);
  // Storage is mocked: the signed upload is answered here, and the request body the page sent is kept.
  let uploads = 0;
  await page.route(/\/object\/upload\/sign\//, async (route) => {
    uploads += 1;
    await route.fulfill({ status: 200, json: { Key: "request-photos/mock" } });
  });
  const sent = page.waitForRequest(
    (request) => request.method() === "POST" && request.url().includes("/requests"),
  );

  await page.goto(`${prefix}/w/pro-workshop`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: t.publicRequest.form.send })).toBeVisible();

  // Empty form: the required fields say so and nothing is sent.
  await page.getByRole("button", { name: t.publicRequest.form.send }).click();
  await expect(page.getByText(t.publicRequest.form.errors.required)).toHaveCount(3);

  await page.getByLabel(t.publicRequest.form.name, { exact: true }).fill("Mona Adel");
  await page.getByLabel(t.publicRequest.form.phone, { exact: true }).fill("010 1234 5678");
  await page.getByLabel(t.publicRequest.form.piece, { exact: true }).fill("Black abaya");
  const photo = await jpegWithGps(page, 1200, 800);
  await page
    .getByTestId("request-photo-input")
    .setInputFiles({ name: "model.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(page.getByTestId("request-photo")).toHaveCount(1);
  await page.getByRole("button", { name: t.publicRequest.form.send }).click();

  await expect(page.getByText(t.publicRequest.sent.title)).toBeVisible();
  const body = (await sent).postDataJSON() as { phone: string; photos: unknown[]; website?: string };
  expect(body.photos).toHaveLength(1);
  expect(body.website).toBeUndefined();
  expect(uploads).toBe(1);
});

test("an unknown link shows that it does not work, and the page is not indexed", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  const response = await page.goto(`${prefix}/w/no-such-workshop`);
  await expect(page.getByText(t.publicRequest.notFound.title)).toBeVisible();
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
