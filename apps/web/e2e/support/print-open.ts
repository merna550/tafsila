/** Helper of the e2e specs that print or open WhatsApp: records `window.print` and `window.open` instead of calling them. */
import type { Page } from "@playwright/test";

declare global {
  /** What the page recorded instead of really printing or opening WhatsApp. */
  interface Window {
    /** How many times the page asked to print. */
    __printCount?: number;
    /** The URLs the page tried to open. */
    __opened?: string[];
  }
}

/**
 * Replaces `window.print` and `window.open` with recorders, so a test can see them called without a dialog or a new tab.
 *
 * @param page - The page.
 */
export async function recordPrintAndOpen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__printCount = 0;
    window.__opened = [];
    window.print = () => {
      window.__printCount = (window.__printCount ?? 0) + 1;
    };
    window.open = (url) => {
      window.__opened?.push(String(url));
      return null;
    };
  });
}
