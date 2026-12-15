/** Turns a CSV file or the phone's picked contacts into the rows the import API takes (FR-WS-04). */
import { MAX_IMPORT_ROWS, type ImportClientRow, type ImportRowStatus } from "@tafsila/schemas";
import { normalizeClientPhone, parseCsvRows } from "@tafsila/utils";

/** A row read from the file or a contact; `phone` may be empty, which is marked invalid on screen without asking the API. */
export interface ImportCandidate {
  /** Name to store; the phone when the source had no name. */
  readonly name: string;
  /** Phone as written in the source (empty when there was none). */
  readonly phone: string;
  /** Area, when the file has that column. */
  readonly area?: string;
}

/** Result of reading a CSV text. */
export interface CsvRows {
  /** Candidates in file order, at most {@link MAX_IMPORT_ROWS}. */
  readonly rows: readonly ImportCandidate[];
  /** True when the file had more rows than one import accepts; the extra ones are left out. */
  readonly tooMany: boolean;
}

/** A contact as `navigator.contacts.select(["name", "tel"])` returns it. */
export interface PickedContact {
  /** Names of the contact (usually one). */
  readonly name?: readonly string[];
  /** Phone numbers of the contact. */
  readonly tel?: readonly string[];
}

/** Column positions found in the header, or the default positions. */
interface Columns {
  readonly name: number;
  readonly phone: number;
  readonly area: number;
}

/** Header words (lower case) for each column, English and Arabic. */
const HEADERS = {
  name: ["name", "الاسم", "اسم"],
  phone: ["phone", "mobile", "tel", "الهاتف", "الموبايل", "رقم", "التليفون"],
  area: ["area", "المنطقة"],
} as const;

/** Column positions used when the file has no header row. */
const DEFAULT_COLUMNS: Columns = { name: 0, phone: 1, area: -1 };

/** Longest name and area the API accepts. */
const MAX_NAME = 120;
const MAX_AREA = 60;

/**
 * Finds the column of one kind in a header row.
 *
 * @param header - Trimmed, lower-cased header cells.
 * @param words - Header words of that kind.
 * @returns The column index, or -1.
 */
function find(header: readonly string[], words: readonly string[]): number {
  return header.findIndex((cell) => words.includes(cell));
}

/**
 * Reads the first row as a header when it names the name or phone column.
 *
 * @param first - First row of the file.
 * @returns The columns, or null when the row is data.
 */
function readHeader(first: readonly string[]): Columns | null {
  const header = first.map((cell) => cell.trim().toLowerCase());
  const columns = {
    name: find(header, HEADERS.name),
    phone: find(header, HEADERS.phone),
    area: find(header, HEADERS.area),
  };
  if (columns.name < 0 && columns.phone < 0) return null;
  return {
    name: columns.name >= 0 ? columns.name : DEFAULT_COLUMNS.name,
    phone: columns.phone >= 0 ? columns.phone : DEFAULT_COLUMNS.phone,
    area: columns.area,
  };
}

/**
 * Builds one candidate from a row of cells.
 *
 * @param cells - The row.
 * @param columns - Where each field is.
 * @returns The candidate, or null for a row with neither a name nor a phone.
 */
function toCandidate(cells: readonly string[], columns: Columns): ImportCandidate | null {
  const phone = (cells[columns.phone] ?? "").trim();
  const name = (cells[columns.name] ?? "").trim();
  if (phone === "" && name === "") return null;
  const area = columns.area >= 0 ? (cells[columns.area] ?? "").trim() : "";
  return {
    name: (name || phone).slice(0, MAX_NAME),
    phone,
    ...(area ? { area: area.slice(0, MAX_AREA) } : {}),
  };
}

/**
 * Reads a CSV text: the header row is optional (found by English or Arabic words), otherwise column 1 is the name and column 2 the phone; blank lines are dropped.
 *
 * @param text - File text, with or without a BOM.
 * @returns The candidates and whether the file was too long.
 */
export function rowsFromCsv(text: string): CsvRows {
  const all = parseCsvRows(text);
  const columns = all[0] ? readHeader(all[0]) : null;
  const data = columns ? all.slice(1) : all;
  const rows = data.flatMap((cells) => toCandidate(cells, columns ?? DEFAULT_COLUMNS) ?? []);
  return { rows: rows.slice(0, MAX_IMPORT_ROWS), tooMany: rows.length > MAX_IMPORT_ROWS };
}

/**
 * Builds candidates from picked contacts: the first number the API will accept, else the first number.
 *
 * @param contacts - Contacts from the picker.
 * @returns One candidate per contact that has a number, at most {@link MAX_IMPORT_ROWS}.
 */
export function rowsFromContacts(contacts: readonly PickedContact[]): CsvRows {
  const rows = contacts.flatMap((contact): ImportCandidate[] => {
    const numbers = (contact.tel ?? []).map((tel) => tel.trim()).filter(Boolean);
    const phone = numbers.find((tel) => normalizeClientPhone(tel) !== null) ?? numbers[0];
    if (phone === undefined) return [];
    return [{ name: (contact.name?.[0]?.trim() || phone).slice(0, MAX_NAME), phone }];
  });
  return { rows: rows.slice(0, MAX_IMPORT_ROWS), tooMany: rows.length > MAX_IMPORT_ROWS };
}

/**
 * The rows the API can take: those with a phone, each with its position in `candidates`.
 *
 * @param candidates - All rows shown.
 * @returns Request rows and the matching positions.
 */
export function sendable(candidates: readonly ImportCandidate[]): {
  readonly rows: ImportClientRow[];
  readonly positions: number[];
} {
  const positions = candidates.flatMap((row, index) => (row.phone === "" ? [] : [index]));
  const rows = positions.map((index) => {
    const { name, phone, area } = candidates[index] as ImportCandidate;
    return { name, phone, ...(area ? { area } : {}) };
  });
  return { rows, positions };
}

/** One line of the import list: the candidate and what the dry run said about it. */
export interface ImportLine {
  /** Position in the read rows. */
  readonly index: number;
  /** The row. */
  readonly row: ImportCandidate;
  /** Verdict: `new` can be selected; the rest are greyed. */
  readonly status: ImportRowStatus;
  /** Normalised phone from the server, if valid. */
  readonly phone: string | null;
}

/** What the import dialog needs from the flow hook. */
export interface ImportFlow {
  /** Lines in file order. */
  readonly lines: readonly ImportLine[];
  /** Positions of the selected lines. */
  readonly selected: ReadonlySet<number>;
  /** Changes one line's selection. */
  readonly toggle: (index: number, on: boolean) => void;
  /** Room the plan has (null = unlimited or not known yet). */
  readonly remaining: number | null;
  /** True when the source had more rows than one import takes. */
  readonly tooMany: boolean;
  /** True while a request runs. */
  readonly pending: boolean;
  /** Takes rows read from a source and asks the server what would happen. */
  readonly load: (read: CsvRows) => Promise<void>;
  /** Imports the selected lines; resolves true on success. */
  readonly run: () => Promise<boolean>;
  /** Forgets everything (dialog closed). */
  readonly reset: () => void;
}

/** The Contact Picker as the dialog sees it. */
export interface ContactPicker {
  /** True when the browser can pick contacts. */
  readonly supported: boolean;
  /** Opens the picker; resolves with the chosen contacts (empty when she cancels). */
  readonly pick: () => Promise<PickedContact[]>;
}
