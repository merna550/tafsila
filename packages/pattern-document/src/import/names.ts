/** Cleans names that come out of an imported file: they are shown and printed, so they must not mislead (issue #551). */

/** Longest name of a piece, in characters. */
const MAX_NAME_LENGTH = 60;
/** Text read before cleaning; the rest could only be spaces or removed characters. */
const MAX_READ_LENGTH = 1000;
/** Control characters, halves of surrogate pairs, line separators and the byte order mark. */
const UNSAFE = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\uFEFF]/gu;
/**
 * Characters that show nothing: marks that turn the direction of the text, so a name could read as another one, and
 * other hidden ones. The two joiners stay, because Arabic script and emoji need them.
 */
const HIDDEN = /(?![\u200C\u200D])[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/gu;
/** Something that can be seen. */
const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}]/u;

/**
 * A name that is safe to store and show.
 *
 * @param text - Any text.
 * @param maxLength - Longest result, in characters.
 * @returns The cleaned name, or undefined when nothing is left.
 */
export function cleanName(text: string | undefined, maxLength: number = MAX_NAME_LENGTH): string | undefined {
  if (text === undefined) return undefined;
  const plain = text.slice(0, MAX_READ_LENGTH).replace(UNSAFE, " ").replace(HIDDEN, "");
  const name = [...plain.split(/\s+/).filter(Boolean).join(" ")].slice(0, maxLength).join("").trim();
  return VISIBLE.test(name) ? name : undefined;
}
