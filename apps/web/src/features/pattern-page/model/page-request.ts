/** What the URL of the pattern page asks for: the client, one of her measurement sets, an ease and seam allowances (issue #506). */
import {
  SEAM_ALLOWANCE_LIMITS_MM,
  easeProfileSchema,
  edgeKindSchema,
  type EaseProfile,
  type EdgeKind,
  type MeasurementSet,
} from "@tafsila/schemas";
import { z } from "zod";
import { withClientSet, type PatternOptionsValue } from "@/features/pattern-options";

/** Seam allowances named in the URL, in mm; only the edge kinds that were named. */
export type SeamRequest = Readonly<Partial<Record<EdgeKind, number>>>;

/** A parsed request; every part is optional and was checked on its own. */
export interface PageRequest {
  /** The client the pattern is for. */
  readonly clientId?: string;
  /** One of that client's measurement sets; only ever present together with `clientId`. */
  readonly setId?: string;
  /** Ease preference. */
  readonly ease?: EaseProfile;
  /** Seam allowances by edge kind. */
  readonly seam?: SeamRequest;
}

/** Raw search params as Next gives them. */
type RawParams = Readonly<Record<string, string | string[] | undefined>>;

/**
 * Takes the first value of a search param.
 *
 * @param value - One value or a list.
 * @returns The first value.
 */
function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Reads `side:15,hem:30`: a pair that is not an edge kind or not a whole number of mm in range is dropped.
 *
 * @param text - The raw parameter.
 * @returns The valid pairs, or undefined when none is valid.
 */
function parseSeam(text: string | undefined): SeamRequest | undefined {
  if (text === undefined) return undefined;
  const seam: Partial<Record<EdgeKind, number>> = {};
  for (const pair of text.split(",")) {
    const [name, raw] = pair.split(":");
    const kind = edgeKindSchema.safeParse(name);
    const mm = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
    const inRange = mm >= SEAM_ALLOWANCE_LIMITS_MM.min && mm <= SEAM_ALLOWANCE_LIMITS_MM.max;
    if (kind.success && inRange) seam[kind.data] = mm;
  }
  return Object.keys(seam).length === 0 ? undefined : seam;
}

/**
 * Parses the search params of the pattern page; anything invalid is dropped alone, and a set without a client is dropped.
 *
 * @param raw - Values as Next gives them.
 * @returns The valid parts.
 */
export function parsePageRequest(raw: RawParams): PageRequest {
  const clientId = z.uuid().safeParse(first(raw.clientId));
  const setId = z.uuid().safeParse(first(raw.setId));
  const ease = easeProfileSchema.safeParse(first(raw.ease));
  const seam = parseSeam(first(raw.seam));
  return {
    ...(clientId.success ? { clientId: clientId.data } : {}),
    ...(clientId.success && setId.success ? { setId: setId.data } : {}),
    ...(ease.success ? { ease: ease.data } : {}),
    ...(seam === undefined ? {} : { seam }),
  };
}

/**
 * Builds the URL of the pattern page for a design.
 *
 * @param designId - The design.
 * @param request - What to ask for.
 * @returns The path with its query.
 */
export function patternHref(designId: string, request: PageRequest = {}): string {
  const query = new URLSearchParams();
  if (request.clientId !== undefined) query.set("clientId", request.clientId);
  if (request.clientId !== undefined && request.setId !== undefined) query.set("setId", request.setId);
  if (request.ease !== undefined) query.set("ease", request.ease);
  if (request.seam !== undefined) {
    const pairs = edgeKindSchema.options.flatMap((kind) => {
      const mm = request.seam?.[kind];
      return mm === undefined ? [] : [`${kind}:${mm}`];
    });
    if (pairs.length > 0) query.set("seam", pairs.join(","));
  }
  const text = query.toString().replaceAll("%3A", ":").replaceAll("%2C", ",");
  const path = `/designs/${designId}/pattern`;
  return text === "" ? path : `${path}?${text}`;
}

/**
 * A key that names what the request chooses, so the page applies it once. The client alone is not a choice: it only
 * preselects, as before.
 *
 * @param request - The request.
 * @returns The key, or null when the request chooses nothing.
 */
export function requestKey(request: PageRequest): string | null {
  if (request.setId === undefined && request.ease === undefined && request.seam === undefined) return null;
  return patternHref("x", request);
}

/** The options a request gives a design, and whether the asked-for set was usable. */
export interface AppliedRequest {
  /** The options to edit. */
  readonly options: PatternOptionsValue;
  /** False when a set was asked for but is not in that client's list. */
  readonly setFound: boolean;
}

/**
 * Lays a request over the options a design starts with. The set must be in the client's own list: otherwise her newest
 * is used and the caller says so.
 *
 * @param base - The options the saved version gives.
 * @param request - The request.
 * @param sets - The request's client's sets, newest first.
 * @returns The options and whether the set was found.
 */
export function applyRequest(
  base: PatternOptionsValue,
  request: PageRequest,
  sets: readonly MeasurementSet[],
): AppliedRequest {
  let options: PatternOptionsValue = {
    ...base,
    easeProfile: request.ease ?? base.easeProfile,
    seamAllowanceMm: { ...base.seamAllowanceMm, ...request.seam },
  };
  if (request.setId === undefined || request.clientId === undefined) return { options, setFound: true };
  const asked = sets.find((set) => set.id === request.setId);
  options = withClientSet(options, request.clientId, asked ?? sets[0] ?? null);
  return { options, setFound: asked !== undefined };
}
