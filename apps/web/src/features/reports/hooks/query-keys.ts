/** Query keys of the reports feature. Issuing a report invalidates `reportKeys.list`. */
import type { PreviewReportInput } from "@tafsila/schemas";

/** Prefix of everything about reports. */
const ALL = ["reports"] as const;

/**
 * Key of the previous reports list.
 *
 * @param limit - How many rows were asked for.
 * @returns The query key.
 */
function list(limit: number): readonly ["reports", "list", number] {
  return ["reports", "list", limit] as const;
}

/**
 * Key of one preview.
 *
 * @param input - The preview body.
 * @returns The query key.
 */
function preview(input: PreviewReportInput): readonly ["reports", "preview", PreviewReportInput] {
  return ["reports", "preview", input] as const;
}

/**
 * Key of one issued report.
 *
 * @param id - Report id.
 * @returns The query key.
 */
function detail(id: string): readonly ["reports", "detail", string] {
  return ["reports", "detail", id] as const;
}

/**
 * Key of the day of the oldest order of a client, or of the whole workshop.
 *
 * @param clientId - Client id, or empty for the workshop.
 * @returns The query key.
 */
function firstOrder(clientId: string): readonly ["reports", "first-order", string] {
  return ["reports", "first-order", clientId] as const;
}

/** All query keys of the feature. */
export const reportKeys = { all: ALL, list, preview, detail, firstOrder };
