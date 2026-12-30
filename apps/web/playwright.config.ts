/** Playwright config for the web e2e flows: Arabic and English, mobile and desktop widths, against a production build. */
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

// The app needs a valid configuration to boot. The home flows call no external service, so the non-secret CI
// placeholders are used; values already in the environment win (Node does not override them).
// The chat flow (#344) ends its quota after three messages; the API reads this when the production server starts.
process.env.CHAT_MESSAGES_PER_DESIGN ??= "3";
process.loadEnvFile(new URL("../../.github/ci.env", import.meta.url).pathname);
const CHROMIUM_PATH = process.env.PLAYWRIGHT_CHROMIUM_PATH;

/** Builds the browser launch options; a preinstalled Chromium can be chosen through PLAYWRIGHT_CHROMIUM_PATH. */
const launchOptions = CHROMIUM_PATH ? { executablePath: CHROMIUM_PATH } : {};

/** The browser profile of one viewport. */
const viewports = {
  desktop: { ...devices["Desktop Chrome"], launchOptions },
  mobile: { ...devices["Pixel 7"], launchOptions },
  // The narrowest phone the app supports (360 px): used only by the pinch and drag spec of the pattern viewer.
  mobile360: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 }, launchOptions },
  // The phone board of the pattern editor is drawn at 390 px.
  phone390: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, launchOptions },
  // A tablet on its side: the narrowest screen with the panels of the pattern editor (1024 px).
  tablet: { ...devices["Pixel 7"], viewport: { width: 1024, height: 768 }, launchOptions },
} as const;

/** The specs that need real touch input: the viewer runs at 360 px, the editor on a tablet and at 390 px. */
const TOUCH_SPECS = /(viewer|editor)-(touch|phone)/;
/** Specs of the canvases: the touch ones have their own projects, the mouse and keyboard ones run on desktop only. */
const CANVAS_SPECS = /pattern-(viewer|editor)/;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    {
      name: "ar-desktop",
      use: { ...viewports.desktop, locale: "ar-EG" },
      metadata: { locale: "ar" },
      testIgnore: TOUCH_SPECS,
    },
    {
      name: "ar-mobile",
      use: { ...viewports.mobile, locale: "ar-EG" },
      metadata: { locale: "ar" },
      testIgnore: CANVAS_SPECS,
    },
    {
      name: "en-desktop",
      use: { ...viewports.desktop, locale: "en-US" },
      metadata: { locale: "en" },
      testIgnore: TOUCH_SPECS,
    },
    {
      name: "en-mobile",
      use: { ...viewports.mobile, locale: "en-US" },
      metadata: { locale: "en" },
      testIgnore: CANVAS_SPECS,
    },
    {
      name: "mobile-360",
      use: { ...viewports.mobile360, locale: "ar-EG" },
      metadata: { locale: "ar" },
      testMatch: /viewer-touch/,
    },
    {
      name: "tablet",
      use: { ...viewports.tablet, locale: "ar-EG" },
      metadata: { locale: "ar" },
      testMatch: /editor-touch/,
    },
    {
      name: "ar-phone-390",
      use: { ...viewports.phone390, locale: "ar-EG" },
      metadata: { locale: "ar" },
      testMatch: /editor-phone/,
    },
    {
      name: "en-phone-390",
      use: { ...viewports.phone390, locale: "en-US" },
      metadata: { locale: "en" },
      testMatch: /editor-phone/,
    },
  ],
  webServer: {
    command: `pnpm build && node ../../scripts/check-engine-chunk.mjs .next && pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
