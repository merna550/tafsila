/** The editing commands as plain data (FR-EDIT-01, FR-EDIT-06), so a list of them can be stored or replayed. */
import type {
  DocumentGuide,
  DocumentLayer,
  DocumentLine,
  DocumentNodeType,
  DocumentPiece,
  Point,
} from "@tafsila/schemas";
import type { HandleSide, NodeInsertion } from "./node-edits";

/** Names a piece. */
export interface PieceTarget {
  /** The piece. */
  readonly pieceId: string;
}

/** Names an open line. */
export interface LineTarget {
  /** The internal or construction line. */
  readonly lineId: string;
}

/** What holds the nodes a command changes: the outline of a piece, or an open line. */
export type PathTarget = PieceTarget | LineTarget;

/** The node a command changes. */
type NodeTarget = PathTarget & {
  /** The node. */
  readonly nodeId: string;
};

/** New name or count of a piece; what is absent stays. */
export interface PieceInfo {
  /** Name in both languages. */
  readonly name?: DocumentPiece["name"];
  /** How many are cut. */
  readonly quantity?: number;
}

/** What can be changed of a layer; what is absent stays. */
export type LayerChanges = Partial<Pick<DocumentLayer, "name" | "visible" | "locked">>;

/**
 * What each command carries. Node positions are in the coordinates of what holds the node: of the piece for a piece and
 * its internal lines, of the canvas for a construction line. Lengths in mm.
 */
export interface CommandPayloads {
  "add-piece": { readonly piece: DocumentPiece };
  /** Its internal lines go with it, and notches that pair with it lose their partner. */
  "remove-piece": PieceTarget;
  /** `to` is the new placement on the canvas; the drawing of the piece does not change. */
  "move-piece": PieceTarget & { readonly to: Point };
  /** `toDeg` is the new angle, clockwise; the middle of the piece stays where it is. */
  "rotate-piece": PieceTarget & { readonly toDeg: number };
  "set-piece-info": PieceTarget & PieceInfo;
  /** `mm: null` goes back to the document setting. */
  "set-edge-allowance": PieceTarget & { readonly edgeId: string; readonly mm: number | null };
  "move-node": NodeTarget & { readonly to: Point };
  "move-handle": NodeTarget & { readonly side: HandleSide; readonly to: Point };
  "insert-node": PathTarget & NodeInsertion;
  "remove-node": NodeTarget;
  "set-node-type": NodeTarget & { readonly nodeType: DocumentNodeType };
  "add-line": { readonly line: DocumentLine };
  "remove-line": LineTarget;
  /** `by` is how far every node moves. */
  "move-line": LineTarget & { readonly by: Point };
  "add-guide": { readonly guide: DocumentGuide };
  "move-guide": { readonly guideId: string; readonly atMm: number };
  "remove-guide": { readonly guideId: string };
  "add-layer": { readonly layer: DocumentLayer };
  "update-layer": { readonly layerId: string; readonly changes: LayerChanges };
  /** What lies on it goes to the first unlocked layer of the same kind. */
  "remove-layer": { readonly layerId: string };
  /** Puts a piece or a line on another layer. */
  "set-layer": PathTarget & { readonly layerId: string };
}

/** Name of a command. */
export type CommandType = keyof CommandPayloads;

/** Every edit of a document. */
export type EditorCommand = {
  [K in CommandType]: { readonly type: K; readonly payload: CommandPayloads[K] };
}[CommandType];
