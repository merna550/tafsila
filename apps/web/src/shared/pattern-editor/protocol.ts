/** Messages between the editor page and its worker (spike #541). */
import type { PatternDocument } from "@tafsila/schemas";

/** What the page asks for. */
export type EditorRequest =
  | { readonly id: number; readonly kind: "open-sample" }
  | { readonly id: number; readonly kind: "finish"; readonly doc: PatternDocument; readonly pieceId: string }
  | { readonly id: number; readonly kind: "export"; readonly doc: PatternDocument };

/** The derived part of one piece: everything that needs geometry. */
export interface FinishedView {
  /** Cut line as SVG path data. */
  readonly cutD: string;
  /** How the cut line was made; `failed` means none exists. */
  readonly cutLine: "engine" | "cleaned" | "failed";
  /** Length of each edge, mm. */
  readonly edgeMm: Readonly<Record<string, number>>;
  /** Time the worker took, ms. */
  readonly ms: number;
}

/** What the worker answers. */
export type EditorResponse =
  | { readonly id: number; readonly ok: true; readonly kind: "open-sample"; readonly doc: PatternDocument }
  | { readonly id: number; readonly ok: true; readonly kind: "finish"; readonly view: FinishedView }
  | {
      readonly id: number;
      readonly ok: true;
      readonly kind: "export";
      readonly bytes: Uint8Array<ArrayBuffer>;
      readonly pages: number;
      /** Report rows that did not pass. */
      readonly problems: readonly { readonly ar: string; readonly en: string }[];
    }
  | { readonly id: number; readonly ok: false; readonly code: string };
