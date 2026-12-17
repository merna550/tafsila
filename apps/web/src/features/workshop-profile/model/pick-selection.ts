/** Selection state of the pick dialog: which photos are chosen, their captions and the number that still fits. Pure functions. */
import type { AddPortfolioItemInput } from "@tafsila/schemas";

/** One photo the dialog can add: a delivered order's photo or an uploaded one. */
export type PickTarget =
  | { readonly kind: "order"; readonly orderId: string; readonly index: number }
  | { readonly kind: "upload"; readonly path: string };

/**
 * Stable key of a target, used for selection and captions.
 *
 * @param target - The photo.
 * @returns The key.
 */
export function targetKey(target: PickTarget): string {
  return target.kind === "order" ? `order:${target.orderId}:${target.index}` : `upload:${target.path}`;
}

/**
 * Adds or removes a key, refusing to go above the room left.
 *
 * @param selected - Chosen keys.
 * @param key - The key pressed.
 * @param room - How many more photos the portfolio can take.
 * @returns The new selection.
 */
export function toggleKey(selected: readonly string[], key: string, room: number): readonly string[] {
  if (selected.includes(key)) return selected.filter((item) => item !== key);
  return selected.length >= room ? selected : [...selected, key];
}

/**
 * Builds the add requests of the chosen targets, in the order they were chosen.
 *
 * @param targets - Every photo the dialog shows.
 * @param selected - Chosen keys.
 * @param captions - Captions by key.
 * @returns The requests; the confirmation is always true because the dialog asks for it before it adds.
 */
export function toAddRequests(
  targets: readonly PickTarget[],
  selected: readonly string[],
  captions: Readonly<Record<string, string>>,
): AddPortfolioItemInput[] {
  return selected.flatMap((key): AddPortfolioItemInput[] => {
    const target = targets.find((candidate) => targetKey(candidate) === key);
    if (!target) return [];
    const caption = (captions[key] ?? "").trim();
    return [
      target.kind === "order"
        ? { source: "order", orderId: target.orderId, photoIndex: target.index, caption, confirmed: true }
        : { source: "upload", path: target.path, caption, confirmed: true },
    ];
  });
}

/** A photo uploaded in this dialog: its object path and a local preview. */
export interface UploadedPhoto {
  readonly path: string;
  readonly preview: string;
}

/** What the dialog reads and calls. */
export interface PickDialogState {
  readonly selected: readonly string[];
  readonly captions: Readonly<Record<string, string>>;
  readonly uploads: readonly UploadedPhoto[];
  readonly confirmed: boolean;
  readonly problem: string | undefined;
  readonly uploading: boolean;
  readonly adding: boolean;
  readonly toggle: (key: string) => void;
  readonly setCaption: (key: string, value: string) => void;
  readonly setConfirmed: (value: boolean) => void;
  readonly upload: (files: readonly File[]) => Promise<void>;
  readonly submit: () => Promise<void>;
}
