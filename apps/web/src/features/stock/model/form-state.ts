/** Shapes of the two dialogs' state: what the hooks return and the presentational dialogs read. */
import type { StockItem } from "@tafsila/schemas";
import type { ItemField, ItemValues, MovementField, MovementValues } from "./stock-forms";

/** What kind of movement the form records. */
export type MovementKind = "purchase" | "use" | "adjust";

/** What the dialog reads and calls. */
export interface MovementForm {
  /** The typed values. */
  readonly values: MovementValues;
  /** Changes some values and forgets the server's old refusal. */
  readonly edit: (patch: Partial<MovementValues>) => void;
  /** Id of the chosen item ("" while none). */
  readonly chosen: string;
  /** Chooses an item. */
  readonly setChosen: (id: string) => void;
  /** The item the movement is on, once known. */
  readonly target: StockItem | undefined;
  /** Problems found by the last check, per field. */
  readonly errors: Partial<Record<MovementField, "required" | "invalid">>;
  /** Server refusal text to show, or null. */
  readonly problem: string | null;
  /** True while saving. */
  readonly pending: boolean;
  /** Checks the form and saves it. */
  readonly save: () => Promise<void>;
}

/** What the dialog reads and calls. */
export interface ItemForm {
  /** The typed values. */
  readonly values: ItemValues;
  /** Changes some values. */
  readonly edit: (patch: Partial<ItemValues>) => void;
  /** Problems found by the last check, per field. */
  readonly errors: Partial<Record<ItemField, "required" | "invalid">>;
  /** Server refusal text to show, or null. */
  readonly problem: string | null;
  /** True while saving. */
  readonly pending: boolean;
  /** Checks the form and saves it. */
  readonly save: () => Promise<void>;
}
