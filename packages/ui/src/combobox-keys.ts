/** The keyboard rules of a {@link Combobox}, as a pure function so they can be tested without a browser. */

/** What a key press sees. */
export interface ComboboxKeyInput {
  /** `KeyboardEvent.key`. */
  readonly key: string;
  /** Whether the list is open. */
  readonly open: boolean;
  /** Index of the highlighted row, or -1. */
  readonly active: number;
  /** Number of rows in the list. */
  readonly count: number;
}

/** What the combobox does about the key. */
export interface ComboboxKeyResult {
  /** Whether the list is open afterwards. */
  readonly open: boolean;
  /** The highlighted row afterwards, or -1. */
  readonly active: number;
  /** True when the highlighted row is chosen. */
  readonly pick: boolean;
  /** True when the browser's own action (submit, Escape closing a dialog, caret move) must not run. */
  readonly consume: boolean;
}

/**
 * Where an arrow key moves the highlight: from the first or last row when the list was closed, else one row with wrap-around.
 *
 * @param input - The key (ArrowDown or ArrowUp) and the state.
 * @returns The new highlighted row.
 */
function arrowTarget({ key, open, active, count }: Readonly<ComboboxKeyInput>): number {
  if (key === "ArrowDown") return open ? (active + 1) % count : 0;
  return open ? (active - 1 + count) % count : count - 1;
}

/**
 * Decides what a key does in a combobox: arrows move the highlight (and open the list), Enter chooses the highlighted row
 * and never submits the form while the list is open, Escape closes only the list, Tab leaves and closes it.
 *
 * @param input - The key and the current state.
 * @returns The new state and whether the key was used.
 */
export function comboboxKey(input: Readonly<ComboboxKeyInput>): ComboboxKeyResult {
  const { key, open, active, count } = input;
  const idle: ComboboxKeyResult = { open, active, pick: false, consume: false };
  const arrow = (key === "ArrowDown" || key === "ArrowUp") && count > 0;
  if (arrow) return { ...idle, open: true, active: arrowTarget(input), consume: true };
  if (open && (key === "Enter" || key === "Escape")) {
    return { open: false, active: -1, pick: key === "Enter" && active >= 0, consume: true };
  }
  return key === "Tab" ? { ...idle, open: false, active: -1 } : idle;
}
