/** One place that checks and normalises the phone of a client for create and update. */
import { normalizeClientPhone } from "@tafsila/utils";
import { AppError } from "../domain/errors";

/**
 * Returns the input with its phone in E.164, leaving an absent phone absent and a null phone (clear) as null.
 *
 * @param input - Validated create or update body.
 * @returns The same fields with `phone` normalised.
 * @throws {AppError} CLIENT_PHONE_INVALID when the phone is neither an Egyptian mobile nor an international number.
 */
export function normalizeClientFields<T extends { readonly phone?: string | null }>(input: T): T {
  if (input.phone === undefined || input.phone === null) return input;
  const phone = normalizeClientPhone(input.phone);
  if (!phone) throw new AppError("CLIENT_PHONE_INVALID");
  return { ...input, phone };
}
