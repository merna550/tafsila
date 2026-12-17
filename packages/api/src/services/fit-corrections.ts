/** Use cases of the fitting (FR-WS-21, FR-WS-22): note corrections, preview what changes, apply them as a new version, suggest a stored value. */
import {
  FIT_HINT_ORDERS,
  type ApplyFitCorrectionsInput,
  type ApplyFitCorrectionsResult,
  type CorrectionHintsResponse,
  type FitCorrectionsResponse,
  type FitPreview,
  type MeasurementSet,
  type Measurements,
  type PatternVersion,
  type ReplaceFitCorrectionsInput,
} from "@tafsila/schemas";
import { AppError, NotFoundError } from "../domain/errors";
import { applyDeltas, changedPieces, correctionHints, type Delta } from "../domain/fit-corrections";
import { checkMeasurements, warningsOf } from "../domain/measurements-check";
import { regeneratePattern, runPattern, type PatternInputs } from "../domain/run-pattern";
import type { Analytics } from "../ports/analytics";
import type { Clock } from "../ports/clock";
import type { ClientRepository } from "../ports/client-repository";
import type { DesignRepository } from "../ports/design-repository";
import type { FitCorrectionRepository, StoredFitCorrection } from "../ports/fit-correction-repository";
import type { MeasurementSetRepository } from "../ports/measurement-set-repository";
import type { OrderRepository } from "../ports/order-repository";
import type { PatternVersionRepository } from "../ports/pattern-version-repository";
import type { AuthContext } from "../ports/token-verifier";

/** Ports the fitting use cases need. */
export interface FitCorrectionDeps {
  readonly orders: OrderRepository;
  readonly fitCorrections: FitCorrectionRepository;
  readonly designs: DesignRepository;
  readonly versions: PatternVersionRepository;
  readonly measurementSets: MeasurementSetRepository;
  readonly clients: ClientRepository;
  readonly clock: Clock;
  readonly analytics: Analytics;
}

/**
 * The version a fitting starts from: the one the order is linked to, else the current version of its design.
 *
 * @param deps - Orders, designs and versions.
 * @param ctx - Verified caller.
 * @param order - The order's links.
 * @returns The version, or undefined when the order has no pattern.
 */
async function baseVersion(
  deps: Pick<FitCorrectionDeps, "designs" | "versions">,
  ctx: AuthContext,
  order: { readonly designId: string | null; readonly patternVersionId: string | null },
): Promise<PatternVersion | undefined> {
  const versionId =
    order.patternVersionId ??
    (order.designId ? (await deps.designs.get(ctx, order.designId))?.currentVersion?.id : undefined);
  return versionId ? deps.versions.get(ctx, versionId) : undefined;
}

/**
 * The engine inputs of a stored version.
 *
 * @param version - A stored version.
 * @param measurements - The measurements to draft with.
 * @returns Inputs for the engine.
 */
function inputsOf(version: PatternVersion, measurements: Measurements): PatternInputs {
  return {
    spec: version.spec,
    measurements,
    sizeLabel: version.sizeLabel ?? "",
    easeProfile: version.easeProfile,
    options: version.options,
  };
}

/** The corrected measurements and the engine's accepted draft for them. */
interface Drafted {
  readonly measurements: Measurements;
  readonly run: ReturnType<typeof runPattern>;
}

/**
 * Applies the deltas, validates the measurements and runs the engine, without writing anything.
 *
 * @param deps - Clock.
 * @param version - The version the fitting starts from.
 * @param deltas - The corrections.
 * @returns The corrected measurements and the accepted run.
 * @throws {AppError} VALIDATION_FAILED or MEASUREMENTS_INVALID for the numbers, PATTERN_INVALID when the engine refuses the result.
 */
function draft(
  deps: Pick<FitCorrectionDeps, "clock">,
  version: PatternVersion,
  deltas: readonly Delta[],
): Drafted {
  const measurements = applyDeltas(version.measurements, deltas);
  checkMeasurements(measurements);
  return { measurements, run: runPattern(deps.clock, inputsOf(version, measurements)) };
}

/**
 * What applying the pending corrections would do, or `invalid` when it could not be applied.
 *
 * @param deps - Clock and versions.
 * @param ctx - Verified caller.
 * @param version - The version the fitting starts from.
 * @param deltas - The pending corrections.
 * @returns The preview.
 */
async function previewOf(
  deps: Pick<FitCorrectionDeps, "clock" | "versions">,
  ctx: AuthContext,
  version: PatternVersion,
  deltas: readonly Delta[],
): Promise<FitPreview> {
  const latest = await deps.versions.list(ctx, version.designId, { limit: 1, offset: 0 });
  const nextVersionNo = (latest?.items[0]?.versionNo ?? version.versionNo) + 1;
  try {
    const { run } = draft(deps, version, deltas);
    const before = regeneratePattern(deps.clock, inputsOf(version, version.measurements));
    return {
      nextVersionNo,
      changedPieces: changedPieces(before.result, run.result),
      status: run.status,
    };
  } catch (error) {
    if (error instanceof AppError) return { nextVersionNo, changedPieces: [], status: "invalid" };
    throw error;
  }
}

/**
 * Builds the response of the corrections routes.
 *
 * @param deps - Orders, designs, versions and the clock.
 * @param ctx - Verified caller.
 * @param order - The order's links.
 * @param stored - The order's corrections.
 * @returns Corrections, the linked pattern and the preview.
 */
async function toResponse(
  deps: FitCorrectionDeps,
  ctx: AuthContext,
  order: { readonly designId: string | null; readonly patternVersionId: string | null },
  stored: readonly StoredFitCorrection[],
): Promise<FitCorrectionsResponse> {
  const corrections = [...stored];
  const version = await baseVersion(deps, ctx, order);
  if (!version) return { corrections, pattern: null, preview: null };
  const pending = stored.filter((row) => row.appliedVersionNo === null);
  return {
    corrections,
    pattern: {
      designId: version.designId,
      versionId: version.id,
      versionNo: version.versionNo,
      measurementsMm: Object.fromEntries(
        Object.entries(version.measurements).filter(
          (entry): entry is [string, number] => typeof entry[1] === "number",
        ),
      ),
    },
    preview: pending.length > 0 ? await previewOf(deps, ctx, version, pending) : null,
  };
}

/**
 * Reads an order the caller may change.
 *
 * @param deps - Orders.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The order.
 * @throws {NotFoundError} When the order is missing or the caller may not edit it.
 */
async function editableOrder(deps: Pick<FitCorrectionDeps, "orders">, ctx: AuthContext, orderId: string) {
  // Noting or applying a correction changes the order's work, so it needs the same permission as editing the order.
  if (!(await deps.orders.canEdit(ctx, orderId))) throw new NotFoundError("order");
  const order = await deps.orders.get(ctx, orderId);
  if (!order) throw new NotFoundError("order");
  return order;
}

/**
 * Lists the order's corrections with the linked pattern and what the pending ones would change.
 *
 * @param deps - Ports.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The corrections, the pattern and the preview.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 */
export async function getFitCorrections(
  deps: FitCorrectionDeps,
  ctx: AuthContext,
  orderId: string,
): Promise<FitCorrectionsResponse> {
  const order = await deps.orders.get(ctx, orderId);
  const stored = order ? await deps.fitCorrections.list(ctx, orderId) : undefined;
  if (!order || !stored) throw new NotFoundError("order");
  return toResponse(deps, ctx, order, stored);
}

/**
 * Replaces the pending corrections (notes only: nothing is drawn).
 *
 * @param deps - Ports.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @param input - The new pending list.
 * @returns The corrections after the change.
 * @throws {NotFoundError} When the order is missing or the caller may not edit it.
 */
export async function replaceFitCorrections(
  deps: FitCorrectionDeps,
  ctx: AuthContext,
  orderId: string,
  input: ReplaceFitCorrectionsInput,
): Promise<FitCorrectionsResponse> {
  const order = await editableOrder(deps, ctx, orderId);
  const stored = await deps.fitCorrections.replacePending(ctx, orderId, input.corrections);
  if (!stored) throw new NotFoundError("order");
  return toResponse(deps, ctx, order, stored);
}

/**
 * The label of the set a fitting makes: "fitting" and the Cairo date.
 *
 * @param now - Current time.
 * @returns For example `fitting 2026-12-17`.
 */
function fittingLabel(now: Date): string {
  return `fitting ${new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(now)}`;
}

/**
 * Applies the pending corrections: a new measurement set (old measurements plus the deltas) and a new version of the linked
 * design. Everything is checked first (measurements, engine report); only then are the set, the version and the links written in
 * one transaction, so a refused pattern saves nothing (ADR-445).
 *
 * @param deps - Ports.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @param input - Whether the set becomes the client's newest.
 * @returns The set, the version, the report and the pieces that changed.
 * @throws {NotFoundError} When the order is missing or the caller may not edit it.
 * @throws {AppError} FIT_NOTHING_TO_APPLY, FIT_NO_PATTERN, VALIDATION_FAILED or MEASUREMENTS_INVALID.
 * @throws {PatternInvalidError} When the engine refuses the corrected measurements.
 */
export async function applyFitCorrections(
  deps: FitCorrectionDeps,
  ctx: AuthContext,
  orderId: string,
  input: ApplyFitCorrectionsInput,
): Promise<ApplyFitCorrectionsResult> {
  const order = await editableOrder(deps, ctx, orderId);
  const pending =
    (await deps.fitCorrections.list(ctx, orderId))?.filter((row) => row.appliedVersionNo === null) ?? [];
  if (pending.length === 0) throw new AppError("FIT_NOTHING_TO_APPLY");
  const version = await baseVersion(deps, ctx, order);
  if (!version) throw new AppError("FIT_NO_PATTERN");
  const { measurements, run } = draft(deps, version, pending);
  const before = regeneratePattern(deps.clock, inputsOf(version, version.measurements));
  const label = fittingLabel(deps.clock.now());
  const written = await deps.fitCorrections.apply(ctx, orderId, {
    pendingIds: pending.map((row) => row.id),
    set: {
      ...(input.updateClient ? { clientId: order.clientId } : {}),
      label,
      ...(version.sizeLabel ? { sizeLabel: version.sizeLabel } : {}),
      measurements,
    },
    version: {
      designId: version.designId,
      spec: version.spec,
      measurements,
      sizeLabel: version.sizeLabel ?? label,
      easeProfile: version.easeProfile,
      options: { ...version.options },
      engineVersion: run.engineVersion,
      validationStatus: run.status,
      inputHash: run.inputHash,
    },
  });
  if (!written) throw new NotFoundError("order");
  deps.analytics.capture(ctx.userId, "pattern_version_saved", {
    category: version.spec.category,
    validation_status: run.status,
    engine_ms: run.engineMs,
    reused: false,
  });
  return {
    measurementSet: { ...written.set, warnings: warningsOf(measurements) },
    version: written.version,
    report: run.result.validation,
    changedPieces: changedPieces(before.result, run.result),
  };
}

/**
 * Finds what the client's last three corrected orders agree on, with a suggested stored value.
 *
 * @param deps - Ports.
 * @param ctx - Verified caller.
 * @param clientId - Client id.
 * @returns The hints (empty until three orders agree).
 * @throws {NotFoundError} When the client is missing or not the caller's.
 */
export async function getCorrectionHints(
  deps: Pick<FitCorrectionDeps, "clients" | "fitCorrections" | "measurementSets">,
  ctx: AuthContext,
  clientId: string,
): Promise<CorrectionHintsResponse> {
  if (!(await deps.clients.get(ctx, clientId))) throw new NotFoundError("client");
  const recent = await deps.fitCorrections.recentForClient(ctx, clientId, FIT_HINT_ORDERS);
  if (recent.length < FIT_HINT_ORDERS) return { hints: [] };
  const newest = await deps.measurementSets.list(ctx, { clientId, limit: 1, offset: 0 });
  return { hints: correctionHints(recent, newest.items[0]?.measurements) };
}

/**
 * Saves the suggested value of a hint as the client's newest measurement set.
 *
 * @param deps - Ports.
 * @param ctx - Verified caller.
 * @param clientId - Client id.
 * @param key - The measurement of the hint.
 * @returns The new set with its warnings.
 * @throws {NotFoundError} When the client is missing, there is no such hint or the client has no stored set.
 * @throws {AppError} VALIDATION_FAILED or MEASUREMENTS_INVALID when the new value is not plausible.
 */
export async function acceptCorrectionHint(
  deps: Pick<FitCorrectionDeps, "clients" | "fitCorrections" | "measurementSets" | "clock">,
  ctx: AuthContext,
  clientId: string,
  key: string,
): Promise<MeasurementSet> {
  const { hints } = await getCorrectionHints(deps, ctx, clientId);
  const hint = hints.find((item) => item.measurementKey === key);
  if (!hint || hint.currentMm === null || hint.suggestedMm === null)
    throw new NotFoundError("correction hint");
  const newest = (await deps.measurementSets.list(ctx, { clientId, limit: 1, offset: 0 })).items[0];
  if (!newest) throw new NotFoundError("measurement set");
  const measurements = applyDeltas(newest.measurements, [
    { measurementKey: key, deltaMm: hint.suggestedMm - hint.currentMm },
  ]);
  checkMeasurements(measurements);
  const stored = await deps.measurementSets.create(
    ctx,
    {
      clientId,
      label: fittingLabel(deps.clock.now()),
      ...(newest.sizeLabel ? { sizeLabel: newest.sizeLabel } : {}),
      measurements,
    },
    "fitting",
  );
  return { ...stored, warnings: warningsOf(measurements) };
}
