/** CSV text helpers, no library: split with quotes, quote a cell, add or remove the byte order mark Excel needs for Arabic. */

/**
 * Picks the delimiter: a semicolon when the header has one and no comma (Excel with a decimal comma writes this).
 *
 * @param firstLine - First line of the file.
 * @returns "," or ";".
 */
function detectDelimiter(firstLine: string): "," | ";" {
  return firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
}

/** Reading state of the CSV splitter. */
interface SplitState {
  /** Finished rows. */
  rows: string[][];
  /** Cells of the row being read. */
  row: string[];
  /** Text of the cell being read. */
  cell: string;
  /** True between quotes. */
  quoted: boolean;
}

/**
 * Ends the cell being read.
 *
 * @param state - Splitter state (changed in place).
 */
function endCell(state: SplitState): void {
  state.row.push(state.cell);
  state.cell = "";
}

/**
 * Ends the row being read.
 *
 * @param state - Splitter state (changed in place).
 */
function endRow(state: SplitState): void {
  endCell(state);
  state.rows.push(state.row);
  state.row = [];
}

/**
 * Reads one character inside quotes: a doubled quote is a quote, a single one ends the quoted part.
 *
 * @param state - Splitter state (changed in place).
 * @param char - Current character.
 * @param next - The character after it.
 * @returns How many extra characters were used.
 */
function readQuoted(state: SplitState, char: string, next: string | undefined): number {
  if (char !== '"') {
    state.cell += char;
    return 0;
  }
  if (next === '"') {
    state.cell += '"';
    return 1;
  }
  state.quoted = false;
  return 0;
}

/**
 * Reads one character outside quotes.
 *
 * @param state - Splitter state (changed in place).
 * @param char - Current character.
 * @param next - The character after it.
 * @param delimiter - Cell delimiter.
 * @returns How many extra characters were used.
 */
function readPlain(state: SplitState, char: string, next: string | undefined, delimiter: string): number {
  if (char === '"') state.quoted = true;
  else if (char === delimiter) endCell(state);
  else if (char === "\n" || char === "\r") {
    endRow(state);
    return char === "\r" && next === "\n" ? 1 : 0;
  } else state.cell += char;
  return 0;
}

/** The byte order mark (U+FEFF): Excel needs it at the start of a UTF-8 file to show Arabic. */
// eslint-disable-next-line no-magic-numbers -- U+FEFF is the BOM code point
const BOM = String.fromCharCode(0xfeff);

/**
 * Splits CSV text into rows of cells: quotes, doubled quotes, line breaks inside quotes, `\r\n`, `\n` and a BOM.
 *
 * @param text - File text.
 * @returns Rows of cells.
 */
export function parseCsvRows(text: string): string[][] {
  const clean = stripBom(text);
  const delimiter = detectDelimiter(clean.split(/\r\n|\n|\r/, 1)[0] ?? "");
  const state: SplitState = { rows: [], row: [], cell: "", quoted: false };
  for (let i = 0; i < clean.length; i += 1) {
    const char = clean[i] as string;
    const next = clean[i + 1];
    i += state.quoted ? readQuoted(state, char, next) : readPlain(state, char, next, delimiter);
  }
  if (state.cell !== "" || state.row.length > 0) endRow(state);
  return state.rows;
}

/**
 * Removes a leading byte order mark.
 *
 * @param text - File text.
 * @returns The text without the mark.
 */
export function stripBom(text: string): string {
  return text.startsWith(BOM) ? text.slice(1) : text;
}

/**
 * Puts a byte order mark in front of the text so Excel reads it as UTF-8.
 *
 * @param text - File text.
 * @returns The text starting with the mark.
 */
export function withBom(text: string): string {
  return `${BOM}${stripBom(text)}`;
}

/**
 * Quotes a cell when it contains a comma, a quote or a line break.
 *
 * @param cell - Cell text.
 * @returns Text safe to join with commas.
 */
function quoteCell(cell: string): string {
  return /[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
}

/**
 * Writes one CSV line (no line break).
 *
 * @param cells - Cell texts.
 * @returns The cells quoted where needed and joined with commas.
 */
export function toCsvLine(cells: readonly string[]): string {
  return cells.map(quoteCell).join(",");
}
