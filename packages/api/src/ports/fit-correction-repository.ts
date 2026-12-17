/** Fit correction repository port: the deltas noted at a fitting and the one transaction that turns them into a version (ADR-445). */
import type {
  FitCorrectionInput,
  FitPhotoSlot,
  PatternVersion,
  SaveMeasurementSetInput,
} from "@tafsila/schemas";
import type { OrderDeltas } from "../domain/fit-corrections";
import type { StoredMeasurementSet } from "./measurement-set-repository";
import type { NewPatternVersion } from "./pattern-version-repository";
import type { AuthContext } from "./token-verifier";

/** A correction as stored: `appliedVersionNo` is joined from the version it produced. */
export interface StoredFitCorrection {
  readonly id: string;
  readonly position: number;
  readonly measurementKey: string;
  readonly deltaMm: number;
  readonly note: string | null;
  readonly appliedVersionNo: number | null;
  readonly createdAt: string;
}

/** Everything `apply` writes, already validated and drafted by the service: nothing here can fail an engine check. */
export interface FitApplyPlan {
  /** The ids of the pending corrections the plan was built from; the write refuses (FIT_CORRECTIONS_CHANGED) when they differ. */
  readonly pendingIds: readonly string[];
  /** The new measurement set (label, size label, the client when it becomes hers, the corrected measurements). */
  readonly set: SaveMeasurementSetInput;
  /** The version to append; its `measurementSetId` is filled with the new set's id inside the transaction. */
  readonly version: Omit<NewPatternVersion, "measurementSetId">;
}

/** What `apply` wrote. */
export interface FitApplyOutcome {
  readonly set: StoredMeasurementSet;
  readonly version: PatternVersion;
}

/** The fitting photo paths of an order and the workshop owner they belong to (not necessarily the caller, once teams exist). */
export interface FitPhotoPaths {
  readonly ownerId: string;
  readonly paths: Partial<Record<FitPhotoSlot, string>>;
}

/** Stores and reads fit corrections. Another workshop's order behaves as if it did not exist. */
export interface FitCorrectionRepository {
  /**
   * Lists the corrections of an order (pending and applied), in mark order.
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @returns The corrections, or undefined when the order is missing or not the caller's.
   */
  list(ctx: AuthContext, orderId: string): Promise<StoredFitCorrection[] | undefined>;
  /**
   * Replaces the pending corrections (applied ones stay as history) in one transaction; marks are numbered in list order.
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @param items - The new pending list, one per measurement.
   * @returns The corrections after the change, or undefined when the order is missing or not the caller's.
   */
  replacePending(
    ctx: AuthContext,
    orderId: string,
    items: readonly FitCorrectionInput[],
  ): Promise<StoredFitCorrection[] | undefined>;
  /**
   * Writes the new set, appends the version, links both to the order and marks the pending corrections as applied: all or
   * nothing in one transaction.
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @param plan - The validated set and version.
   * @returns What was written, or undefined when the order or its design is missing or not the caller's (nothing is kept).
   * @throws {AppError} FIT_CORRECTIONS_CHANGED when the pending corrections are no longer the ones in the plan (nothing is kept).
   */
  apply(ctx: AuthContext, orderId: string, plan: FitApplyPlan): Promise<FitApplyOutcome | undefined>;
  /**
   * Reads the corrections of the client's most recent orders that have any, newest order first.
   *
   * @param ctx - Verified caller.
   * @param clientId - Client id.
   * @param limit - How many orders to return.
   * @returns One entry per order.
   */
  recentForClient(ctx: AuthContext, clientId: string, limit: number): Promise<OrderDeltas[]>;
  /**
   * Reads the fitting photo paths of an order.
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @returns The order's owner (the workshop the paths belong to) and the stored paths by slot, or undefined when the order is missing or not the caller's.
   */
  getPhotoPaths(ctx: AuthContext, orderId: string): Promise<FitPhotoPaths | undefined>;
  /**
   * Sets or clears the path of one fitting photo (does not touch storage).
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @param slot - Front or back.
   * @param path - The object path, or null to clear it.
   * @returns True when the order was found and updated.
   */
  setPhotoPath(ctx: AuthContext, orderId: string, slot: FitPhotoSlot, path: string | null): Promise<boolean>;
}
