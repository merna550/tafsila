/** Helper of the e2e specs that use a workshop's public request link. */
import { randomInt } from "node:crypto";
import type { Page } from "@playwright/test";
import type { projectLocale } from "./app";

/** The range of the Egyptian mobile numbers the helper makes up (eight digits after 010). */
const PHONE_RANGE = { min: 10_000_000, max: 99_999_999 } as const;

/** What {@link sendRequest} needs. */
export interface SendRequestOptions {
  /** Language URL prefix. */
  readonly prefix: string;
  /** The workshop's request-link slug. */
  readonly slug: string;
  /** The form labels of the page language. */
  readonly labels: ReturnType<typeof projectLocale>["t"]["publicRequest"]["form"];
  /** Client name. */
  readonly name: string;
}

/**
 * Sends a request through a workshop's public link, without a photo.
 *
 * @param page - The page.
 * @param options - Where to send it and who from.
 */
export async function sendRequest(page: Page, options: SendRequestOptions): Promise<void> {
  const { prefix, slug, labels, name } = options;
  await page.goto(`${prefix}/w/${slug}`);
  await page.getByLabel(labels.name, { exact: true }).fill(name);
  await page
    .getByLabel(labels.phone, { exact: true })
    .fill(`010${randomInt(PHONE_RANGE.min, PHONE_RANGE.max)}`);
  await page.getByLabel(labels.piece, { exact: true }).fill("Linen jacket");
  await page.getByRole("button", { name: labels.send }).click();
}
