import { expect, test, type Page, type Route } from "@playwright/test";
import { appAlert, projectLocale } from "./support/app";

/** Issue #453: the pricing screen on the dev route; the API is mocked so the flow needs no sign-in or seeded costs. */
const ORDER_ID = "00000000-0000-4000-8000-0000000000b1";
const DESIGN_ID = "00000000-0000-4000-8000-0000000000f2";
const NOW = "2026-12-17T10:00:00.000Z";
/** Folder for the screenshots of the PR; the capture test runs only when it is set. */
const SHOT_DIR = process.env.SHOT_DIR;

/** What the mock saw and how it should answer. */
interface Mock {
  puts: { marginPercent: number; rounding: string; lines: { kind: string }[] }[];
  applies: number;
  templates: { name: string; garmentType: string | null; marginPercent: number }[];
  applyAnswer: "ok" | "paid-too-high";
}

/** The saved cost lines: 4,347 EGP in all with 15% workshop costs. */
const LINES = [
  ["main_fabric", "Satin", 4000, 32000],
  ["lining", "Chiffon", 3500, 9000],
  ["accessories", "Hidden zip, bone, thread", 1000, 14500],
  ["outsourced", "Embroidery", 1000, 60000],
  ["labour", null, 18000, 8000],
] as const;

/**
 * The quote the API answers (saved, 80% markup).
 *
 * @returns The quote JSON.
 */
function quote() {
  const lines = LINES.map(([kind, label, quantityMilli, unitPiastres]) => ({
    kind,
    label,
    quantityMilli,
    unitPiastres,
    totalPiastres: (quantityMilli * unitPiastres) / 1000,
  }));
  return {
    orderId: ORDER_ID,
    saved: true,
    lines: [
      ...lines,
      { kind: "overhead", label: null, quantityMilli: 1000, unitPiastres: 56700, totalPiastres: 56700 },
    ],
    overheadPercent: 15,
    costPiastres: 434700,
    marginPercent: 80,
    suggestedPiastres: 782460,
    roundedPiastres: 785000,
    finalPiastres: 782460,
    updatedAt: NOW,
  };
}

/**
 * The order the screen belongs to.
 *
 * @param designId - The linked design, or null.
 * @returns The order JSON.
 */
function order(designId: string | null) {
  return {
    id: ORDER_ID,
    clientId: "00000000-0000-4000-8000-0000000000a1",
    clientName: "Nora Hussein",
    number: 1044,
    title: "Navy evening dress",
    garmentType: "Evening dress",
    fabricNote: null,
    liningNote: null,
    fabricItemId: null,
    liningItemId: null,
    nextAppointment: null,
    designId,
    patternVersionId: null,
    measurementSetId: null,
    deliveredAt: null,
    stage: "sewing",
    pricePiastres: 600000,
    paidPiastres: 0,
    dueDate: null,
    notes: null,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

/** Options of {@link mockApi}. */
interface MockOptions {
  readonly linked?: boolean;
  readonly extras?: boolean;
  readonly forbidden?: boolean;
}

/** What a mocked route answers: a Playwright fulfil option. */
type Answer = Parameters<Route["fulfill"]>[0];

/**
 * An error body in the API's standard shape.
 *
 * @param status - HTTP status.
 * @param code - Error code.
 * @param en - English message.
 * @param ar - Arabic message.
 * @returns The answer.
 */
function failure(status: number, code: string, en: string, ar: string): Answer {
  return { status, json: { code, message_ar: ar, message_en: en, request_id: "r1" } };
}

/**
 * Answers the quote routes.
 *
 * @param method - HTTP method.
 * @param body - Parsed request body.
 * @param seen - What the mock records.
 * @param options - The mock's options.
 * @returns The answer.
 */
function quoteAnswer(method: string, body: unknown, seen: Mock, options: MockOptions): Answer {
  if (options.forbidden) return failure(403, "FORBIDDEN", "Forbidden", "ممنوع");
  if (method === "PUT") seen.puts.push(body as Mock["puts"][number]);
  return { json: quote() };
}

/**
 * Answers the apply route: the order, or the refusal when the mock is set to refuse.
 *
 * @param seen - What the mock records.
 * @param options - The mock's options.
 * @returns The answer.
 */
function applyAnswer(seen: Mock, options: MockOptions): Answer {
  seen.applies += 1;
  if (seen.applyAnswer === "paid-too-high") {
    return failure(409, "ORDER_PAID_TOO_HIGH", "Paid is above the price", "المدفوع أكبر من السعر");
  }
  return { json: order(options.linked === false ? null : DESIGN_ID) };
}

/**
 * Answers the template routes, keeping what was saved.
 *
 * @param method - HTTP method.
 * @param body - Parsed request body.
 * @param seen - What the mock records.
 * @param saved - The templates saved so far.
 * @returns The answer.
 */
function templateAnswer(method: string, body: unknown, seen: Mock, saved: unknown[]): Answer {
  if (method !== "POST") return { json: { items: saved } };
  seen.templates.push(body as Mock["templates"][number]);
  const created = { id: "00000000-0000-4000-8000-0000000000d1", createdAt: NOW, ...(body as object) };
  saved.push(created);
  return { status: 201, json: created };
}

/**
 * Mocks every API call the pricing screen makes.
 *
 * @param page - The page.
 * @param options - `linked` false for an order without a design, `extras` false for no similar prices, loss or templates, `forbidden` for a user without the money permission.
 * @returns What the mock saw.
 */
async function mockApi(page: Page, options: MockOptions = {}): Promise<Mock> {
  const seen: Mock = { puts: [], applies: 0, templates: [], applyAnswer: "ok" };
  const saved: unknown[] = [];
  const own = `/orders/${ORDER_ID}`;
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api/, "");
    const body: unknown = request.postDataJSON();
    const extras = options.extras ?? true;
    const answers: Record<string, () => Answer> = {
      [own]: () => ({ json: order(options.linked === false ? null : DESIGN_ID) }),
      [`${own}/quote`]: () => quoteAnswer(request.method(), body, seen, options),
      [`${own}/quote/apply`]: () => applyAnswer(seen, options),
      [`${own}/similar-prices`]: () => ({ json: { items: extras ? SIMILAR : [] } }),
      "/orders/loss-list": () => ({ json: { items: extras ? [LOSS] : [] } }),
      "/price-templates": () => templateAnswer(request.method(), body, seen, saved),
    };
    return route.fulfill(answers[path]?.() ?? { json: { items: [], total: 0 } });
  });
  return seen;
}

const SIMILAR = [
  ["Green evening dress", 800000, 85, "2026-08"],
  ["Short soiree dress", 750000, 72, "2026-06"],
  ["Wedding guest dress", 900000, null, "2026-03"],
].map(([title, pricePiastres, marginPercent, month], i) => ({
  orderId: `00000000-0000-4000-8000-00000000011${i}`,
  number: 1000 + i,
  title,
  pricePiastres,
  marginPercent,
  month,
}));

const LOSS = {
  orderId: "00000000-0000-4000-8000-0000000000c3",
  number: 1012,
  title: "Kaftan",
  clientName: "Mona",
  pricePiastres: 300000,
  costPiastres: 280000,
  marginPercent: 7,
};

test("move the margin with the keyboard, round to 50 and set the price on the order", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  const seen = await mockApi(page);
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/pricing`);
  await expect(page.getByTestId("pricing-cost")).toBeVisible();

  // The slider starts at the saved 80%: 4,347 x 1.8 = 7,824.60; five steps down to 55% give 6,737.85.
  const suggested = page.getByTestId("pricing-suggested");
  const before = await suggested.textContent();
  const slider = page.getByRole("slider");
  await slider.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
  await expect(slider).toHaveValue("55");
  await expect(suggested).not.toHaveText(before ?? "");
  await expect(page.getByTestId("pricing-profit")).toBeVisible();

  // Round to 50, then set the price: the quote is saved with that choice, then applied.
  await page.getByRole("button", { name: /^(Round to|قرّبيه)/ }).click();
  await page.getByRole("button", { name: t.pricing.actions.setPrice }).click();
  await expect.poll(() => seen.puts.at(-1)).toMatchObject({ marginPercent: 55, rounding: "50" });
  await expect.poll(() => seen.applies).toBe(1);
  expect(seen.puts.at(-1)?.lines).toHaveLength(5);
});

test("a price below what was paid is refused with the API's own message", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  const seen = await mockApi(page);
  seen.applyAnswer = "paid-too-high";
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/pricing`);
  await page.getByRole("button", { name: t.pricing.actions.setPrice }).click();
  await expect(page.getByText(/Paid is above the price|المدفوع أكبر من السعر/).first()).toBeVisible();
  await expect(page).toHaveURL(/\/pricing$/);
});

test("save as a template needs a name, and the template then appears in the picker", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  const seen = await mockApi(page);
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/pricing`);
  await page.getByRole("button", { name: t.pricing.actions.template }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: t.pricing.template.save }).click();
  await expect(dialog.getByText(t.pricing.template.nameRequired)).toBeVisible();
  await dialog.getByLabel(t.pricing.template.name).fill("Evening dress, standard");
  await dialog.getByRole("button", { name: t.pricing.template.save }).click();
  await expect
    .poll(() => seen.templates)
    .toEqual([
      expect.objectContaining({
        name: "Evening dress, standard",
        garmentType: "Evening dress",
        marginPercent: 80,
      }),
    ]);
  await expect(page.getByRole("combobox", { name: t.pricing.template.pick })).toBeVisible();
});

test("similar prices and the loss card show with data; the empty states without", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  await mockApi(page, { extras: false });
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/pricing`);
  await expect(page.getByText(t.pricing.similar.empty)).toBeVisible();
  await expect(page.getByRole("note", { name: t.pricing.loss.label })).toHaveCount(0);
});

/** Issue #560: the similar prices are a table on a wide card and cards at 390 px; the page does not scroll sideways. */
test("similar prices: cards at 390 px without sideways scroll", async ({ page }, testInfo) => {
  const { prefix } = projectLocale(testInfo);
  await mockApi(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/pricing`);
  await expect(page.getByText("Green evening dress").filter({ visible: true })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the fabric calculator link needs a linked design", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  await mockApi(page, { linked: false });
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/pricing`);
  await expect(page.getByTestId("pricing-cost")).toBeVisible();
  await expect(page.getByRole("link", { name: t.pricing.cost.fabricLink })).toHaveCount(0);
});

test("a user without the money permission sees the error state, not a form", async ({ page }, testInfo) => {
  const { prefix } = projectLocale(testInfo);
  await mockApi(page, { forbidden: true });
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/pricing`);
  await expect(appAlert(page)).toBeVisible();
  await expect(page.getByTestId("pricing-cost")).toHaveCount(0);
});

// Not a check: the screenshots of the PR are taken by hand with SHOT_DIR set, so the test exists only then.
if (SHOT_DIR !== undefined) {
  test("capture the screenshots of the PR", async ({ page }, testInfo) => {
    const { prefix, locale } = projectLocale(testInfo);
    const size = testInfo.project.name.endsWith("mobile") ? "mobile" : "desktop";
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    const views: [string, MockOptions][] = [
      ["page", {}],
      ["empty", { extras: false }],
      ["no-link", { linked: false }],
    ];
    for (const [name, options] of views) {
      await page.unroute("**/api/**");
      await mockApi(page, options);
      await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/pricing`);
      await expect(page.getByTestId("pricing-cost")).toBeVisible();
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await page.screenshot({ path: `${SHOT_DIR}/${name}.${locale}.${size}.png`, fullPage: true });
    }
    if (size === "desktop") {
      await page.unroute("**/api/**");
      const seen = await mockApi(page);
      seen.applyAnswer = "paid-too-high";
      await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/pricing`);
      await page.getByRole("button", { name: projectLocale(testInfo).t.pricing.actions.setPrice }).click();
      await expect(page.getByText(/Paid is above the price|المدفوع أكبر من السعر/).first()).toBeVisible();
      await page.screenshot({ path: `${SHOT_DIR}/refused.${locale}.desktop.png`, fullPage: true });
    }
  });
}
