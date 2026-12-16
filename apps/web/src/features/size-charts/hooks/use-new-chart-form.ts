"use client";
/** Hook behind the new-chart dialog: the typed values, the sizes the chosen source will give, and the body to send. */
import {
  MEASUREMENT_FIELDS,
  OPTIONAL_MEASUREMENT_FIELDS,
  type CreateSizeChartInput,
  type SizeLabelling,
  type WorkshopSizeChartItem,
} from "@tafsila/schemas";
import { readChartCsv, sortSizes } from "@tafsila/utils";
import { useState } from "react";
import { useSizeChart } from "./use-size-charts";

/** The three places a chart can start from. */
export type SourceKind = CreateSizeChartInput["from"]["kind"];

/** Values and derived facts of the form. */
export interface NewChartForm {
  readonly name: string;
  readonly setName: (name: string) => void;
  readonly source: SourceKind;
  readonly setSource: (source: SourceKind) => void;
  readonly copyId: string;
  readonly setCopyId: (id: string) => void;
  readonly labelling: SizeLabelling;
  readonly setLabelling: (labelling: SizeLabelling) => void;
  /** Chosen base size, or "" for automatic. */
  readonly base: string;
  readonly setBase: (base: string) => void;
  /** The charts she can copy. */
  readonly own: readonly WorkshopSizeChartItem[];
  /** Reads the text of a chosen file. */
  readonly setCsv: (text: string) => void;
  /** Sizes the chart will have. */
  readonly sizes: readonly string[];
  /** Number of problems found in the chosen file. */
  readonly fileProblems: number;
  /** True when the form can be sent. */
  readonly ready: boolean;
  /** The body to send. */
  readonly body: CreateSizeChartInput;
}

/**
 * Reads a chosen file's text into its sizes and the count of problems.
 *
 * @param csv - File text, or "" when none.
 * @returns Size labels and problem count.
 */
function summarise(csv: string): { sizes: string[]; problems: number } {
  if (csv === "") return { sizes: [], problems: 0 };
  const read = readChartCsv(csv, { fields: MEASUREMENT_FIELDS, optional: OPTIONAL_MEASUREMENT_FIELDS });
  return { sizes: [...read.sizes], problems: read.problems.length };
}

/** What the body and the check need. */
interface FormInput {
  readonly name: string;
  readonly labelling: SizeLabelling;
  readonly base: string;
  readonly source: SourceKind;
  readonly copyId: string;
  readonly csv: string;
}

/**
 * Builds the request body from the typed values.
 *
 * @param input - Typed values.
 * @returns The body.
 */
function buildBody(input: FormInput): CreateSizeChartInput {
  const from = {
    standard: { kind: "standard" },
    copy: { kind: "copy", chartId: input.copyId },
    csv: { kind: "csv", csv: input.csv },
  }[input.source] as CreateSizeChartInput["from"];
  return {
    name: input.name.trim(),
    labelling: input.labelling,
    ...(input.base === "" ? {} : { baseSize: input.base }),
    from,
  };
}

/**
 * Tells whether the form can be sent: a name, and a readable file when starting from one.
 *
 * @param input - Typed values.
 * @param problems - Problems found in the file.
 * @returns True when ready.
 */
function isReady(input: FormInput, problems: number): boolean {
  if (input.name.trim() === "") return false;
  return input.source !== "csv" || (input.csv !== "" && problems === 0);
}

/**
 * Prepares the form state.
 *
 * @param items - Every chart, the standard one included.
 * @param initialSource - Where the dialog starts.
 * @returns The values, setters and derived facts.
 */
export function useNewChartForm(
  items: readonly WorkshopSizeChartItem[],
  initialSource: SourceKind,
): NewChartForm {
  const own = items.filter((item) => !item.isSystem);
  const standardId = items.find((item) => item.isSystem)?.id ?? "";
  const [name, setName] = useState("");
  const [source, setSource] = useState<SourceKind>(initialSource);
  const [copyId, setCopyId] = useState(own[0]?.id ?? "");
  const [labelling, setLabelling] = useState<SizeLabelling>("letters");
  const [base, setBase] = useState("");
  const [csv, setCsv] = useState("");
  const sourceId = { standard: standardId, copy: copyId, csv: "" }[source];
  const loaded = useSizeChart(sourceId).data;
  const file = summarise(csv);
  const sizes = source === "csv" ? file.sizes : sortSizes(loaded?.sizeOrder ?? []);
  const chosenBase = sizes.includes(base) ? base : "";
  const input = { name, labelling, base: chosenBase, source, copyId, csv };
  return {
    name,
    setName,
    source,
    setSource,
    copyId,
    setCopyId,
    labelling,
    setLabelling,
    base: chosenBase,
    setBase,
    own,
    setCsv,
    sizes,
    fileProblems: file.problems,
    ready: isReady(input, file.problems),
    body: buildBody(input),
  };
}
