/**
 * Reads the text of a chosen file and refuses what must never reach the XML parser (issue #551). Browsers treat entities
 * differently, so nothing here depends on how one of them parses.
 */
import { IMPORT_FILE_LIMITS, ImportError } from "@tafsila/pattern-document";

/** First bytes of a gzip file, which `.svgz` is, as text. */
const GZIP = "\x1f\x8b";
/**
 * The only document type that is allowed: a name and perhaps quoted ids. A bracket outside the quotes would open
 * declarations of its own.
 */
const PLAIN_DOCTYPE = /^<!DOCTYPE\s+svg(?:[^<>[\]"']|"[^"]*"|'[^']*')*>/i;
/** Longest document type that is looked at; the known ones have about 100 characters. */
const MAX_DOCTYPE_LENGTH = 500;

/** The parts of a `File` that are read. */
export type ChosenFile = Pick<File, "size" | "arrayBuffer">;

/**
 * Whether the text declares entities, or a document type that could.
 *
 * @param text - The file.
 * @returns True when it must be refused.
 */
function hasDeclarations(text: string): boolean {
  if (/<!(?:ENTITY|ATTLIST|ELEMENT|NOTATION)/i.test(text)) return true;
  const first = text.search(/<!DOCTYPE/i);
  if (first < 0) return false;
  const rest = text.slice(first, first + MAX_DOCTYPE_LENGTH);
  return !PLAIN_DOCTYPE.test(rest) || /<!DOCTYPE/i.test(text.slice(first + 1));
}

/**
 * Whether a text has more `<` than allowed: a cheap count of elements before anything is built from them.
 *
 * @param text - The file.
 * @returns True above the limit.
 */
function hasTooManyTags(text: string): boolean {
  let count = 0;
  for (let at = text.indexOf("<"); at >= 0; at = text.indexOf("<", at + 1)) {
    count += 1;
    if (count > IMPORT_FILE_LIMITS.tags) return true;
  }
  return false;
}

/**
 * Decodes strict UTF-8. Another encoding could hide a declaration from the checks; a NUL character is what UTF-16 looks
 * like when it is read as UTF-8.
 *
 * @param bytes - The file.
 * @returns The text.
 * @throws {ImportError} IMPORT_NOT_SVG for any other encoding.
 */
function decoded(bytes: Uint8Array): string {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (!text.includes("\0")) return text;
  } catch {
    // Not UTF-8: refused below.
  }
  throw new ImportError("IMPORT_NOT_SVG");
}

/**
 * Reads a file that may be an SVG and checks everything that can be checked without parsing it.
 *
 * @param file - The chosen file. Its name and type are not looked at: they prove nothing.
 * @returns Its text, safe to parse as XML.
 * @throws {ImportError} IMPORT_TOO_LARGE, IMPORT_COMPRESSED, IMPORT_NOT_SVG, IMPORT_HAS_ENTITIES or IMPORT_TOO_COMPLEX.
 */
export async function readSvgText(file: ChosenFile): Promise<string> {
  if (file.size > IMPORT_FILE_LIMITS.bytes) throw new ImportError("IMPORT_TOO_LARGE");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, GZIP.length)) === GZIP)
    throw new ImportError("IMPORT_COMPRESSED");
  const text = decoded(bytes);
  if (hasDeclarations(text)) throw new ImportError("IMPORT_HAS_ENTITIES");
  if (hasTooManyTags(text)) throw new ImportError("IMPORT_TOO_COMPLEX");
  return text;
}
