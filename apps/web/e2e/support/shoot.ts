/** Screenshots for a PR. */
import type { Page } from "@playwright/test";

/** Folder for the screenshots; without it none are taken. */
const SHOT_DIR = process.env.SHOT_DIR;

/**
 * Takes a screenshot when `SHOT_DIR` is set.
 *
 * @param page - The page.
 * @param name - The file name.
 */
export async function shoot(page: Page, name: string): Promise<void> {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, animations: "disabled" });
}
