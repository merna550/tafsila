/** The rules that keep an order's fabric and lining text and its stock item link in step (SRS FR-WS-05, ADR-518). */
import type { Order, UpdateOrderInput } from "@tafsila/schemas";
import { ValidationError } from "./errors";

/** The two kinds of text an order can link to a stock item. */
export type StockLinkSide = "fabric" | "lining";

/** The note and item fields of one side, as an edit request sets them. */
interface SideFields {
  readonly note: string | null | undefined;
  readonly itemId: string | null | undefined;
}

/**
 * The item id a side should hold after an edit: untouched, cleared or the one sent.
 * A changed note without an id clears the link (older callers stay safe), a null note clears it, an unchanged note
 * without an id leaves it alone.
 *
 * @param fields - What the request sets for this side.
 * @param currentNote - The note the order holds now.
 * @returns `undefined` to leave the link, otherwise the id (or null) to store.
 * @throws {ValidationError} When an item id is set while the resulting note is empty.
 */
function nextItemId(fields: SideFields, currentNote: string | null): string | null | undefined {
  const { note, itemId } = fields;
  const resultingNote = note === undefined ? currentNote : note;
  if (itemId && !resultingNote) throw new ValidationError({ itemId: "A stock item needs its note" });
  if (itemId !== undefined) return itemId;
  if (note === undefined || note === currentNote) return undefined;
  return null;
}

/**
 * Applies the link rules to an edit request: fills the item id of each side the edit touches.
 *
 * @param current - The order as it is now.
 * @param patch - The fields about to be set.
 * @returns The patch with `fabricItemId` and `liningItemId` set where the rules say so.
 * @throws {ValidationError} When an item id is set while its note ends up empty.
 */
export function withStockLinks<
  T extends Pick<UpdateOrderInput, "fabricNote" | "fabricItemId" | "liningNote" | "liningItemId">,
>(current: Order, patch: T): T {
  const fabric = nextItemId({ note: patch.fabricNote, itemId: patch.fabricItemId }, current.fabricNote);
  const lining = nextItemId({ note: patch.liningNote, itemId: patch.liningItemId }, current.liningNote);
  const result: Record<string, unknown> = { ...patch };
  delete result.fabricItemId;
  delete result.liningItemId;
  if (fabric !== undefined) result.fabricItemId = fabric;
  if (lining !== undefined) result.liningItemId = lining;
  return result as T;
}
