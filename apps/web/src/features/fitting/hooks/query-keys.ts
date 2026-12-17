/** Query keys of the fitting feature. */

/**
 * Key of one order's pending corrections.
 *
 * @param orderId - Order id.
 * @returns The query key.
 */
function corrections(orderId: string): readonly ["fit-corrections", string] {
  return ["fit-corrections", orderId] as const;
}

/**
 * Key of one order's fitting photos.
 *
 * @param orderId - Order id.
 * @returns The query key.
 */
function photos(orderId: string): readonly ["fit-photos", string] {
  return ["fit-photos", orderId] as const;
}

/**
 * Key of one client's correction hints.
 *
 * @param clientId - Client id.
 * @returns The query key.
 */
function hints(clientId: string): readonly ["correction-hints", string] {
  return ["correction-hints", clientId] as const;
}

/** All query keys of the feature. */
export const fitKeys = { corrections, photos, hints };
