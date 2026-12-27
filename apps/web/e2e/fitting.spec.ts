import { dartedBlouse, sizeM } from "@tafsila/test-fixtures";
import { expect, test, type Page } from "@playwright/test";
import { projectLocale } from "./support/app";

/** Issue #445: the fitting screen on the dev route; the API is mocked so the flow needs no sign-in or pattern in the database. */
const ORDER_ID = "00000000-0000-4000-8000-0000000000b1";
const CLIENT_ID = "00000000-0000-4000-8000-0000000000a1";
const DESIGN_ID = "00000000-0000-4000-8000-0000000000f2";
const VERSION_ID = "00000000-0000-4000-8000-0000000000e1";
/** The numbers of the sample size, without the unit marker. */
const BASE_MM = Object.fromEntries(Object.entries(sizeM).filter(([key]) => key !== "unit"));
const NOW = "2026-12-17T10:00:00.000Z";

/** What the mock saw and how it should answer. */
interface Mock {
  puts: { measurementKey: string; deltaMm: number; note: string | null }[][];
  applies: { updateClient: boolean }[];
  accepted: string[];
  applyAnswer: "ok" | "changed" | "invalid";
}

/**
 * Mocks every API call the fitting screen makes, keeping the corrections the page last saved.
 *
 * @param page - The page.
 * @param linked - False for an order without a linked pattern.
 * @returns What the mock saw.
 */
async function mockApi(page: Page, linked: boolean): Promise<Mock> {
  const seen: Mock = { puts: [], applies: [], accepted: [], applyAnswer: "ok" };
  let list: Mock["puts"][number] = [];
  const answer = () => ({
    corrections: list.map((c, i) => ({
      id: `00000000-0000-4000-8000-00000000010${i}`,
      position: i + 1,
      ...c,
      appliedVersionNo: null,
      createdAt: NOW,
    })),
    pattern: linked
      ? { designId: DESIGN_ID, versionId: VERSION_ID, versionNo: 3, measurementsMm: BASE_MM }
      : null,
    preview:
      linked && list.length > 0
        ? {
            nextVersionNo: 4,
            changedPieces: [{ id: "front-bodice", name: { ar: "أمام الكورساج", en: "Front bodice" } }],
            status: "pass",
          }
        : null,
  });
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api/, "");
    const method = request.method();
    if (path === `/orders/${ORDER_ID}`) return route.fulfill({ json: order() });
    if (path === `/orders/${ORDER_ID}/fit-corrections` && method === "PUT") {
      list = (request.postDataJSON() as { corrections: Mock["puts"][number] }).corrections;
      seen.puts.push(list);
      return route.fulfill({ json: answer() });
    }
    if (path === `/orders/${ORDER_ID}/fit-corrections`) return route.fulfill({ json: answer() });
    if (path === `/orders/${ORDER_ID}/fit-corrections/apply`) {
      seen.applies.push(request.postDataJSON() as { updateClient: boolean });
      return route.fulfill(applyResponse(seen.applyAnswer));
    }
    if (path === `/orders/${ORDER_ID}/fit-photos`) return route.fulfill({ json: { photos: [] } });
    if (path === `/clients/${CLIENT_ID}/correction-hints`) {
      return route.fulfill({ json: { hints: [hint()] } });
    }
    if (path.endsWith("/accept")) {
      seen.accepted.push(path);
      return route.fulfill({ status: 201, json: measurementSet() });
    }
    return route.fulfill({ json: { items: [], total: 0 } });
  });
  return seen;
}

/**
 * The order the screen shows: at the fitting stage.
 *
 * @returns The order JSON.
 */
function order() {
  return {
    id: ORDER_ID,
    clientId: CLIENT_ID,
    clientName: "Nora Hussein",
    number: 1042,
    title: "Fitting dress",
    garmentType: null,
    fabricNote: null,
    liningNote: null,
    fabricItemId: null,
    liningItemId: null,
    nextAppointment: null,
    designId: DESIGN_ID,
    patternVersionId: VERSION_ID,
    measurementSetId: null,
    deliveredAt: null,
    stage: "fitting",
    pricePiastres: 250000,
    paidPiastres: 0,
    dueDate: null,
    notes: null,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

/**
 * One hint: the waist taken in at her last three fittings.
 *
 * @returns The hint JSON.
 */
function hint() {
  return {
    measurementKey: "waist",
    direction: "smaller",
    deltasMm: [-20, -15, -20],
    currentMm: 740,
    suggestedMm: 720,
  };
}

/**
 * A measurement set as the accept route answers.
 *
 * @returns The set JSON.
 */
function measurementSet() {
  return {
    id: "00000000-0000-4000-8000-0000000000c1",
    clientId: CLIENT_ID,
    label: "fitting",
    sizeLabel: null,
    measurements: sizeM,
    warnings: [],
    createdAt: NOW,
  };
}

/**
 * Builds the answer of the apply route.
 *
 * @param kind - Success, a changed list or a refused pattern.
 * @returns The Playwright fulfil options.
 */
function applyResponse(kind: Mock["applyAnswer"]) {
  if (kind === "changed") {
    return {
      status: 409,
      json: {
        code: "FIT_CORRECTIONS_CHANGED",
        message_ar: "تغيّرت",
        message_en: "Changed",
        request_id: "r1",
      },
    };
  }
  if (kind === "invalid") {
    return {
      status: 422,
      json: { code: "PATTERN_INVALID", message_ar: "مرفوض", message_en: "Refused", request_id: "r2" },
    };
  }
  return {
    status: 201,
    json: {
      measurementSet: measurementSet(),
      version: {
        id: "00000000-0000-4000-8000-0000000000e2",
        designId: DESIGN_ID,
        versionNo: 4,
        spec: dartedBlouse,
        measurementSetId: null,
        measurements: sizeM,
        sizeLabel: null,
        easeProfile: "regular",
        options: {},
        engineVersion: "0.0.0",
        validationStatus: "pass",
        inputHash: "fnv1a64:0",
        createdBy: "user",
        createdAt: NOW,
      },
      report: { status: "pass", checks: [] },
      changedPieces: [],
    },
  };
}

test("record corrections with the steps, see the pieces, and apply them as version 4", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  const seen = await mockApi(page, true);
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/fitting`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Nora Hussein");

  // Pick the waist from the list (keyboard Enter), then step it down three times (-1.5 cm).
  await page.getByRole("combobox", { name: t.fitting.rows.addLabel }).click();
  await page.getByRole("option", { name: t.measurements.labels.waist, exact: true }).press("Enter");
  const waist = page.getByTestId("fit-value-waist");
  await expect(waist).toHaveText("0.0");
  const minus = page.getByRole("button", {
    name: t.fitting.rows.minus.replace("{name}", t.measurements.labels.waist),
  });
  await minus.click();
  await minus.click();
  await minus.click();
  await expect(waist).toHaveText("\u22121.5");
  await page
    .getByLabel(t.fitting.rows.note.replace("{name}", t.measurements.labels.waist))
    .fill("tight at the side");

  // The rows are saved by themselves and the server's preview shows the changed piece and the next version.
  await expect
    .poll(() => seen.puts.at(-1))
    .toEqual([{ measurementKey: "waist", deltaMm: -15, note: "tight at the side" }]);
  await expect(page.getByText(/Front bodice|أمام الكورساج/)).toBeVisible();
  await expect(
    page.getByText(t.fitting.pieces.version.replace("{current}", "3").replace("{next}", "4")),
  ).toBeVisible();

  // The hint offers the permanent measurement; accepting calls the accept route.
  await page.getByRole("button", { name: t.fitting.hint.accept.replace("{value}", "72.0") }).click();
  await expect.poll(() => seen.accepted).toEqual([`/clients/${CLIENT_ID}/correction-hints/waist/accept`]);

  // Apply: the button names version 4, and the client's newest set is updated (the default).
  await page.getByRole("button", { name: t.fitting.actions.apply.replace("{n}", "4") }).click();
  await expect.poll(() => seen.applies).toEqual([{ updateClient: true }]);
  await expect(page.getByText(t.fitting.toasts.applied.replace("{n}", "4"), { exact: true })).toBeVisible();
});

test("a refused pattern shows what happened and a changed list asks to check again", async ({
  page,
}, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  const seen = await mockApi(page, true);
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/fitting`);
  await page.getByRole("combobox", { name: t.fitting.rows.addLabel }).click();
  await page.getByRole("option", { name: t.measurements.labels.waist, exact: true }).press("Enter");
  await page
    .getByRole("button", { name: t.fitting.rows.plus.replace("{name}", t.measurements.labels.waist) })
    .click();
  const apply = page.getByRole("button", { name: t.fitting.actions.apply.replace("{n}", "4") });
  await expect(apply).toBeEnabled();

  seen.applyAnswer = "invalid";
  await apply.click();
  await expect(page.getByText(t.fitting.toasts.invalidTitle, { exact: true })).toBeVisible();

  seen.applyAnswer = "changed";
  await apply.click();
  await expect(page.getByText(t.fitting.toasts.changed, { exact: true })).toBeVisible();
});

test("an order without a pattern can only save notes", async ({ page }, testInfo) => {
  const { prefix, t } = projectLocale(testInfo);
  await mockApi(page, false);
  await page.goto(`${prefix}/dev/workshop/orders/${ORDER_ID}/fitting`);
  await expect(page.getByText(t.fitting.actions.noPattern)).toBeVisible();
  await expect(page.getByRole("button", { name: t.fitting.actions.noteOnly })).toBeEnabled();
  await expect(
    page.getByRole("button", { name: t.fitting.actions.apply.replace("{n}", "1") }),
  ).toBeDisabled();
});
