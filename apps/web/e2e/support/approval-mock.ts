/** A stateful mock of the order approval API for the e2e specs and the screenshot script: one order, its live link and its history, shared by the workshop page and the client's page. */
import type { BrowserContext } from "@playwright/test";

/** Ids of the sample order. */
export const ORDER_ID = "00000000-0000-4000-8000-0000000000b1";
const CLIENT_ID = "00000000-0000-4000-8000-0000000000a1";
/** Milliseconds in a minute. */
const MINUTE_MS = 60_000;
/** Digits of the counter in a mock event id. */
const ID_DIGITS = 12;
/** Length of an approval token. */
const TOKEN_LENGTH = 22;
const T0 = "2026-12-20T10:00:00.000Z";

/** Where the link stands. */
type Status = "sent" | "opened" | "noted" | "approved";

/** One history row of the mock. */
interface MockEvent {
  readonly id: string;
  readonly kind: string;
  readonly fromStage: null;
  readonly toStage: null;
  readonly actorId: null;
  readonly data: Record<string, unknown>;
  readonly at: string;
}

/** What the mock holds and what it saw. */
export interface ApprovalMock {
  /** The order's fields that a change request touches, and its stage. */
  order: { stage: string; pricePiastres: number; dueDate: string | null; fabricNote: string | null };
  /** Token of the live link, or null when there is none. */
  token: string | null;
  status: Status;
  note: string | null;
  events: MockEvent[];
  /** Tokens of links that were replaced. */
  superseded: string[];
  /** Change-request bodies received. */
  changeRequests: unknown[];
  /** Whether public links are off (the make-link call answers 404). */
  linksOff: boolean;
  /** Counter that moves the clock one minute per event, so rows stay in order. */
  tick: number;
  /** Origin the page was served from (set by the first call), so link URLs use the real base URL. */
  origin: string;
}

/**
 * A new mock: an order that waits for its deposit and has no link.
 *
 * @returns The state.
 */
export function newApprovalMock(): ApprovalMock {
  return {
    order: {
      stage: "waiting_deposit",
      pricePiastres: 250000,
      dueDate: "2027-01-20",
      fabricNote: "Black crepe",
    },
    token: null,
    status: "sent",
    note: null,
    events: [],
    superseded: [],
    changeRequests: [],
    linksOff: false,
    tick: 0,
    origin: "",
  };
}

/**
 * Appends an event one minute after the last.
 *
 * @param mock - The state.
 * @param kind - Event kind.
 * @param data - Event data.
 */
function log(mock: ApprovalMock, kind: string, data: Record<string, unknown> = {}): void {
  mock.tick += 1;
  const at = new Date(Date.parse(T0) + mock.tick * MINUTE_MS).toISOString();
  mock.events.push({
    id: `00000000-0000-4000-8000-${String(mock.tick).padStart(ID_DIGITS, "0")}`,
    kind,
    fromStage: null,
    toStage: null,
    actorId: null,
    data,
    at,
  });
}

/**
 * Makes a new live link; the old one is remembered as superseded.
 *
 * @param mock - The state.
 * @returns The new token.
 */
function makeLink(mock: ApprovalMock): string {
  if (mock.token) mock.superseded.push(mock.token);
  mock.token = `Tok${String(mock.tick + 1).padStart(2, "0")}AbCdEfGhIjKlMnOpQ`.slice(0, TOKEN_LENGTH);
  mock.status = "sent";
  mock.note = null;
  log(mock, "approval_sent");
  return mock.token;
}

/**
 * The order as the API returns it.
 *
 * @param mock - The state.
 * @returns The order JSON.
 */
function orderJson(mock: ApprovalMock): Record<string, unknown> {
  return {
    id: ORDER_ID,
    clientId: CLIENT_ID,
    clientName: "Heba El-Sayed",
    number: 1059,
    title: "Embroidered abaya",
    garmentType: "Abaya",
    fabricNote: mock.order.fabricNote,
    liningNote: null,
    fabricItemId: null,
    liningItemId: null,
    nextAppointment: null,
    designId: null,
    patternVersionId: null,
    measurementSetId: null,
    deliveredAt: null,
    stage: mock.order.stage,
    approvalStatus: mock.token ? mock.status : null,
    pricePiastres: mock.order.pricePiastres,
    paidPiastres: 0,
    dueDate: mock.order.dueDate,
    notes: null,
    createdAt: T0,
    updatedAt: T0,
  };
}

/**
 * The snapshot the client agrees to.
 *
 * @param mock - The state.
 * @returns The snapshot JSON.
 */
function snapshotJson(mock: ApprovalMock): Record<string, unknown> {
  return {
    title: "Embroidered abaya",
    garmentType: "Abaya",
    fabricNote: mock.order.fabricNote,
    liningNote: null,
    measurementsOn: "2026-12-05",
    pricePiastres: mock.order.pricePiastres,
    depositPiastres: 0,
    dueDate: mock.order.dueDate,
  };
}

/**
 * Answers the client's public routes.
 *
 * @param mock - The state.
 * @param path - Path after /api/public/approvals/.
 * @param body - The JSON body, if any.
 * @returns The status and JSON.
 */
function publicAnswer(mock: ApprovalMock, path: string, body: unknown): { status: number; json: unknown } {
  const [token, action] = path.split("/");
  if (!mock.token || token !== mock.token) {
    return {
      status: 404,
      json: { code: "NOT_FOUND", message_ar: "غير موجود", message_en: "Not found", request_id: "r" },
    };
  }
  if (action === "approve") {
    if (mock.status !== "approved") {
      mock.status = "approved";
      mock.order.stage = "measuring";
      log(mock, "approval_approved");
    }
    return { status: 200, json: { status: "approved" } };
  }
  if (action === "note") {
    mock.status = "noted";
    mock.note = (body as { text: string }).text;
    log(mock, "approval_note");
    return { status: 200, json: { status: "noted" } };
  }
  if (mock.status === "sent") {
    mock.status = "opened";
    log(mock, "approval_opened");
  }
  return {
    status: 200,
    json: {
      workshopName: "Marna Atelier",
      status: mock.status,
      photoUrl: null,
      snapshot: snapshotJson(mock),
    },
  };
}

/**
 * Applies a change request: logs the difference, changes the order and makes a new link.
 *
 * @param mock - The state.
 * @param body - The request body.
 * @returns The status and JSON.
 */
function changeAnswer(mock: ApprovalMock, body: unknown): { status: number; json: unknown } {
  if (mock.status !== "approved") {
    return {
      status: 409,
      json: {
        code: "CHANGE_REQUEST_NOT_NEEDED",
        message_ar: "لسه",
        message_en: "Not approved",
        request_id: "r",
      },
    };
  }
  const { reason, changes } = body as {
    reason: string;
    changes: { pricePiastres?: number; dueDate?: string; fabricNote?: string };
  };
  mock.changeRequests.push(body);
  const data: Record<string, unknown> = { reason };
  if (changes.pricePiastres !== undefined)
    data.price = { from: mock.order.pricePiastres, to: changes.pricePiastres };
  if (changes.dueDate !== undefined) data.dueDate = { from: mock.order.dueDate, to: changes.dueDate };
  if (changes.fabricNote !== undefined) data.fabric = true;
  mock.order = {
    ...mock.order,
    pricePiastres: changes.pricePiastres ?? mock.order.pricePiastres,
    dueDate: changes.dueDate ?? mock.order.dueDate,
    fabricNote: changes.fabricNote ?? mock.order.fabricNote,
  };
  log(mock, "change_request", data);
  const token = makeLink(mock);
  return { status: 201, json: linkJson(mock, token) };
}

/**
 * The link answer of the make-link and change-request routes.
 *
 * @param mock - The state (its origin).
 * @param token - The new token.
 * @returns The JSON.
 */
function linkJson(mock: ApprovalMock, token: string): Record<string, unknown> {
  return { url: `${mock.origin}/a/${token}`, expiresAt: "2027-01-20T10:00:00.000Z", status: "sent" };
}

/**
 * Answers the make-link call: a new link, or 404 while public links are off.
 *
 * @param mock - The state.
 * @returns The status and JSON.
 */
function makeLinkAnswer(mock: ApprovalMock): { status: number; json: unknown } {
  if (mock.linksOff) {
    return {
      status: 404,
      json: { code: "NOT_FOUND", message_ar: "غير موجود", message_en: "Not found", request_id: "r" },
    };
  }
  return { status: 201, json: linkJson(mock, makeLink(mock)) };
}

/**
 * Answers a workshop route, or undefined when the mock does not know it.
 *
 * @param mock - The state.
 * @param method - HTTP method.
 * @param path - Path after /api.
 * @param body - The JSON body, if any.
 * @returns The status and JSON, or undefined.
 */
function workshopAnswer(
  mock: ApprovalMock,
  method: string,
  path: string,
  body: unknown,
): { status: number; json: unknown } | undefined {
  const base = `/orders/${ORDER_ID}`;
  if (path === base) return { status: 200, json: orderJson(mock) };
  if (path === `${base}/events`) return { status: 200, json: { items: mock.events } };
  if (path === `${base}/approval` && method === "POST") return makeLinkAnswer(mock);
  if (path === `${base}/approval`) return approvalState(mock);
  if (path === `${base}/change-requests`) return changeAnswer(mock, body);
  if (path === "/clients" || path.startsWith("/clients?"))
    return { status: 200, json: { items: [], total: 0 } };
  if (path === `/clients/${CLIENT_ID}`) {
    return { status: 200, json: { id: CLIENT_ID, name: "Heba El-Sayed", phone: "+201012345678" } };
  }
  return undefined;
}

/**
 * The workshop's read of the live link.
 *
 * @param mock - The state.
 * @returns The status and JSON.
 */
function approvalState(mock: ApprovalMock): { status: number; json: unknown } {
  if (!mock.token) {
    return {
      status: 404,
      json: { code: "NOT_FOUND", message_ar: "غير موجود", message_en: "Not found", request_id: "r" },
    };
  }
  /**
   * The time of the last event of a kind.
   *
   * @param kind - Event kind.
   * @returns ISO time or null.
   */
  const when = (kind: string): string | null => mock.events.findLast((e) => e.kind === kind)?.at ?? null;
  return {
    status: 200,
    json: {
      status: mock.status,
      createdAt: when("approval_sent") ?? T0,
      expiresAt: "2027-01-20T10:00:00.000Z",
      openedAt: when("approval_opened"),
      notedAt: when("approval_note"),
      approvedAt: when("approval_approved"),
      note: mock.note,
      snapshot: snapshotJson(mock),
      drift: [],
    },
  };
}

/**
 * Routes every `/api` call of a browser context (the workshop page and the client's page share it) to the mock.
 *
 * @param context - The browser context.
 * @param mock - The state.
 */
export async function attachApprovalMock(context: BrowserContext, mock: ApprovalMock): Promise<void> {
  await context.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    mock.origin = url.origin;
    const path = url.pathname.replace(/^\/api/, "");
    const body: unknown = request.postData() ? request.postDataJSON() : undefined;
    const publicPrefix = "/public/approvals/";
    const answer = path.startsWith(publicPrefix)
      ? publicAnswer(mock, path.slice(publicPrefix.length), body)
      : workshopAnswer(mock, request.method(), path, body);
    if (answer) return route.fulfill({ status: answer.status, json: answer.json });
    return route.fulfill({ status: 200, json: { items: [], total: 0 } });
  });
}
