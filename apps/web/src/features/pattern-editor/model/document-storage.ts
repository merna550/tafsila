/** What the screen knows about the stored document and can do with it (issue #575); the hook `useDocumentStorage` builds it. */
import type { PatternDocumentVersion } from "@tafsila/schemas";
import type { SaveProblem, SaveStatus } from "./save-status";
import type { VersionRow } from "./version-rows";

/** The kept versions while they load, once loaded, or with the reason why not. */
export interface KeptVersions {
  /** The versions, newest first, once loaded. */
  readonly data: readonly PatternDocumentVersion[] | undefined;
  /** Why they could not be loaded. */
  readonly error: Error | null;
  /** True until there is an answer. */
  readonly isPending: boolean;
  /** Loads them again. */
  readonly refetch: () => unknown;
}

/** What can be done with the versions. */
export interface VersionActions {
  /** Keeps the drawing as it is now. */
  readonly keepVersion: () => void;
  /** Brings a version back; the server keeps the drawing before it. */
  readonly restoreVersion: (version: VersionRow) => void;
  /** Deletes a version. */
  readonly deleteVersion: (version: VersionRow) => void;
}

/** What the screen can do with the stored document. */
export interface DocumentStorage extends VersionActions {
  /** What to say about saving. */
  readonly status: SaveStatus;
  /** Why edits are not saved; it stays until a save works. */
  readonly problem: SaveProblem | null;
  /** When another page saved the document, during a conflict and once known. */
  readonly newerSavedAt: string | undefined;
  /** Sends unsaved edits now; true when the server has everything. */
  readonly save: () => Promise<boolean>;
  /** The kept versions, newest first. */
  readonly versions: KeptVersions;
  /** True while a version is kept, restored or deleted, or a conflict is settled. */
  readonly isBusy: boolean;
  /** Settles a conflict: goes on with the drawing the server has. */
  readonly openOther: () => void;
  /** Settles a conflict: goes on with this drawing; the other one is kept as a version. */
  readonly keepMine: () => void;
}
