import { expect, test, type Page } from "@playwright/test";
import { projectLocale } from "./support/app";
import * as files from "./support/hostile-svg";

/**
 * Issue #551: files that try to do harm, read by the real parser of the browser. One test per row of the security table
 * in docs/plans/551-svg-import.md; the rows that need no browser are in `svg-text.test.ts` and `read.test.ts`.
 */
test.skip(() => test.info().project.name !== "en-desktop", "the reader has no text and no layout");

/** What the probe prints. */
interface Outcome {
  readonly code?: string;
  readonly drawing?: {
    readonly isSizeKnown: boolean;
    readonly pieces: readonly { readonly name?: string }[];
    readonly leftOut: object;
  };
  readonly document?: { readonly pieces: readonly { readonly id: string }[] } | null;
}

/**
 * Opens the probe.
 *
 * @param page - The page.
 * @param testInfo - The running test, for the language.
 */
async function openProbe(page: Page, testInfo: Parameters<typeof projectLocale>[0]): Promise<void> {
  await page.goto(`/${projectLocale(testInfo).locale}/dev/pattern-import`);
  await page.waitForLoadState("networkidle");
}

/**
 * Imports a file.
 *
 * @param page - The page.
 * @param content - The file.
 * @returns What came out.
 */
async function importFile(page: Page, content: string | Buffer): Promise<Outcome> {
  const buffer = typeof content === "string" ? Buffer.from(content) : content;
  await page
    .getByTestId("import-file")
    .setInputFiles({ name: "drawing.svg", mimeType: "image/svg+xml", buffer });
  const outcome = page.getByTestId("import-outcome");
  await expect(outcome).not.toBeEmpty({ timeout: 20_000 });
  return JSON.parse((await outcome.textContent())!) as Outcome;
}

test("a file with every active element runs nothing, loads nothing and leaves nothing in the page", async ({
  page,
}, testInfo) => {
  await openProbe(page, testInfo);
  // The worker is loaded first, so that its own files are not among the requests.
  await importFile(page, files.svg(files.SQUARE));
  const before = await page.evaluate(() => document.querySelectorAll("*").length);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("dialog", (dialog) => requests.push(`dialog ${dialog.message()}`));
  const { drawing, document: made } = await importFile(page, files.EVERY_ACTIVE_ELEMENT);
  expect(made!.pieces).toHaveLength(1);
  expect(drawing!.leftOut).toMatchObject({ texts: 1, images: 1, copies: 2, styles: 3 });
  // A script or request of the file would have started by now: the next import is a round trip through the worker.
  await importFile(page, files.svg(files.SQUARE));
  expect(requests).toEqual([]);
  // The listener does see a request that is made.
  await page.route("https://evil.test/**", (route) => route.abort());
  await page.evaluate(() => fetch("https://evil.test/control").catch(() => undefined));
  expect(requests).toEqual(["https://evil.test/control"]);
  expect(await page.evaluate(() => (window as { hacked?: unknown }).hacked)).toBeUndefined();
  expect(await page.evaluate(() => document.querySelectorAll("*").length)).toBe(before);
  await expect(
    page.locator("main svg, main script, main image, main iframe, main foreignObject"),
  ).toHaveCount(0);
});

test("names are text: no markup, no turned direction, no key of ours", async ({ page }, testInfo) => {
  await openProbe(page, testInfo);
  const { drawing, document } = await importFile(page, files.MISLEADING_NAMES);
  expect(drawing!.pieces.map((piece) => piece.name)).toEqual([
    "<img src=x onerror=hacked=1>",
    "frotac.exe",
    "__proto__",
    "Back",
    "Sleeve",
  ]);
  expect(document!.pieces.map((piece) => piece.id)).toEqual(["p1", "p2", "p3", "p4", "p5"]);
  await expect(page.locator("main img")).toHaveCount(0);
});

for (const [name, code, content] of files.REFUSED) {
  test(`refuses ${name}`, async ({ page }, testInfo) => {
    await openProbe(page, testInfo);
    expect(await importFile(page, content)).toEqual({ code });
    // The next file works.
    expect((await importFile(page, files.svg(files.SQUARE))).document!.pieces).toHaveLength(1);
  });
}

test("takes files at exactly the limits", async ({ page }, testInfo) => {
  await openProbe(page, testInfo);
  for (const content of [files.nested(files.MOST_LEVELS), files.crowded(files.MOST_ELEMENTS)])
    expect((await importFile(page, content)).document!.pieces).toHaveLength(1);
});

test("hidden, foreign and defined shapes are not read, and a CSS transform is not guessed", async ({
  page,
}, testInfo) => {
  await openProbe(page, testInfo);
  const { drawing } = await importFile(page, files.UNSEEN_SHAPES);
  expect(drawing!.pieces).toHaveLength(1);
  expect(drawing!.leftOut).toMatchObject({ unreadable: 2 });
});

test("floods of attributes and name spaces do not freeze the page", async ({ page }, testInfo) => {
  await openProbe(page, testInfo);
  for (const [content, code] of files.FLOODS) {
    const start = Date.now();
    expect((await importFile(page, content)).code).toBe(code);
    expect(Date.now() - start).toBeLessThan(5000);
  }
});

test("style sheets inside each other do not freeze the page", async ({ page }, testInfo) => {
  await openProbe(page, testInfo);
  const start = Date.now();
  expect((await importFile(page, files.NESTED_SHEETS)).document!.pieces).toHaveLength(1);
  expect(Date.now() - start).toBeLessThan(5000);
});

test("a root with a CSS size is read, and its size must be confirmed", async ({ page }, testInfo) => {
  await openProbe(page, testInfo);
  const { drawing, document: made } = await importFile(page, files.SIZED_BY_CSS);
  expect(made!.pieces).toHaveLength(1);
  expect(drawing!.isSizeKnown).toBe(false);
});

test("a style sheet that moves something is counted, and the size must be confirmed", async ({
  page,
}, testInfo) => {
  await openProbe(page, testInfo);
  const { drawing } = await importFile(page, files.STYLED);
  expect(drawing).toMatchObject({ isSizeKnown: false, leftOut: { styles: 1 } });
});

test("a worker that never answers is stopped after 10 seconds, and the next file works", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    const Real = window.Worker;
    let isFirst = true;
    window.Worker = class extends Real {
      constructor(url: string | URL, options?: WorkerOptions) {
        const endless = URL.createObjectURL(new Blob(["onmessage = () => { for (;;); }"]));
        super(isFirst ? endless : url, isFirst ? {} : options);
        isFirst = false;
      }
    };
  });
  await openProbe(page, testInfo);
  expect(await importFile(page, files.svg(files.SQUARE))).toEqual({ code: "IMPORT_TIMEOUT" });
  expect((await importFile(page, files.svg(files.SQUARE))).document!.pieces).toHaveLength(1);
});
