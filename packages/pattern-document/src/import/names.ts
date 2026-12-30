/** Cleans names that come out of an imported file: they are shown and printed, so they must not mislead (issue #551). */

/** Longest name of a piece, in characters. */
const MAX_NAME_LENGTH = 60;
/** Text read before cleaning; the rest could only be spaces or removed characters. */
const MAX_READ_LENGTH = 1000;
/** Control characters, halves of surrogate pairs, line separators and the byte order mark. */
const UNSAFE = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\uFEFF]/gu;
/** Marks that turn the direction of the text around them, so a name could read as another one. */
const DIRECTION_MARKS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

/**
 * A name that is safe to store and show.
 *
 * @param text - Any text.
 * @param maxLength - Longest result, in characters.
 * @returns The cleaned name, or undefined when nothing is left.
 */
export function cleanName(text: string | undefined, maxLength: number = MAX_NAME_LENGTH): string | undefined {
  if (text === undefined) return undefined;
  const plain = text.slice(0, MAX_READ_LENGTH).replace(UNSAFE, " ").replace(DIRECTION_MARKS, "");
  const name = [...plain.split(/\s+/).filter(Boolean).join(" ")].slice(0, maxLength).join("").trim();
  return name === "" ? undefined : name;
}
