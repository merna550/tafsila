/** Types shared by the hooks that hold the screen's state and the components that show it. */
import type {
  CreateSizeChartInput,
  GradeSizeChartInput,
  MeasurementField,
  SizeLabelling,
  WorkshopSizeChart,
  WorkshopSizeChartItem,
  WorkshopSizeChartResult,
} from "@tafsila/schemas";
import type { ApiIssue } from "@/shared/api";
import type { CellError } from "./chart-grid";

/** Saves a changed chart; resolves with the rule messages when refused, or null when saved. */
export type CommitSizes = (sizes: WorkshopSizeChart["sizes"]) => Promise<readonly ApiIssue[] | null>;

/** What the table reads and calls. */
export interface CellEditing {
  /** Typed text by "size.field" (only cells not saved yet). */
  readonly drafts: Readonly<Record<string, string>>;
  /** Typing problems by "size.field". */
  readonly errors: Readonly<Record<string, CellError>>;
  /** Rule messages of the last refused save. */
  readonly issues: readonly ApiIssue[];
  /** Keeps what is typed. */
  readonly setDraft: (key: string, text: string) => void;
  /** Saves a cell when valid and changed. */
  readonly commit: (size: string, field: MeasurementField, text: string) => Promise<void>;
}

/** What the screen needs. */
export interface SizeChartActions {
  /** Saves the sizes of the chart; resolves with the rule messages when refused, or null when saved. */
  readonly saveSizes: (sizes: WorkshopSizeChart["sizes"]) => Promise<readonly ApiIssue[] | null>;
  /** Grades from the base size; resolves true when done. */
  readonly grade: (steps: GradeSizeChartInput["steps"]) => Promise<boolean>;
  /** Deletes the chart; resolves true when done. */
  readonly remove: () => Promise<boolean>;
  /** Creates a chart; resolves with it, or null when it failed. */
  readonly create: (input: CreateSizeChartInput) => Promise<WorkshopSizeChartResult | null>;
  /** True while any of them runs. */
  readonly pending: boolean;
}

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
