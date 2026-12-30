/** In-memory tables shared by the memory repositories, so deleting a client can cascade to its sets like the database does. */
import type { StoredReport } from "../../ports/report-repository";
import type { PortfolioRow } from "../../ports/portfolio-repository";
import type { ChatRowFields } from "../../domain/chat-message-row";
import { DRAFT, DRAFT_CATALOGUE, DRAFT_RULES } from "@tafsila/fabric-kb";
import { patternVersionSchema } from "@tafsila/schemas";
import type { StoredQuote } from "../../ports/quote-repository";
import type {
  AdminFabric,
  AdminFabricRule,
  Client,
  Design,
  DesignAnalysisState,
  FabricCalc,
  FabricExplanation,
  MeasurementSet,
  PatternDocumentDetail,
  PatternDocumentVersionDetail,
  PatternVersion,
  Order,
  OrderEvent,
  OrderPayment,
  PriceTemplate,
  StockItem,
  StockMovement,
  Profile,
  WorkshopProfile,
  SizeChartResponse,
  SizeLabelling,
  StoredApprovalSnapshot,
} from "@tafsila/schemas";

/** A client row plus its owner. */
export interface ClientRow extends Omit<Client, "summary"> {
  readonly ownerId: string;
}

/** An order row plus its owner (the client name is joined on read, `deliveredAt` is derived from the events). */
export interface OrderRow extends Omit<Order, "clientName" | "deliveredAt"> {
  readonly ownerId: string;
}

/** A logged report plus its owner. */
export interface ReportRow extends StoredReport {
  readonly ownerId: string;
}

/** A portfolio item row plus its owner. */
export interface PortfolioRowWithOwner extends PortfolioRow {
  readonly ownerId: string;
}

/** A stock item row plus its owner. */
export interface StockItemRow extends StockItem {
  readonly ownerId: string;
}

/** A stock movement row plus its owner (rows are never changed or removed). */
export interface StockMovementRow extends StockMovement {
  readonly ownerId: string;
}

/** A quote row plus its owner (one per order). */
export interface OrderQuoteRow extends StoredQuote {
  readonly ownerId: string;
}

/** A price template row plus its owner. */
export interface PriceTemplateRow extends PriceTemplate {
  readonly ownerId: string;
}

/** A payment row plus its owner. */
export interface OrderPaymentRow extends OrderPayment {
  readonly ownerId: string;
}

/** An order history row plus its order and owner. */
export interface OrderEventRow extends OrderEvent {
  readonly orderId: string;
  readonly ownerId: string;
}

/** A measurement set row (without warnings) plus its owner. */
export interface SetRow extends Omit<MeasurementSet, "warnings"> {
  readonly ownerId: string;
  /** Where the set came from (the `source` column). */
  readonly source?: "manual" | "chart" | "fitting" | "import";
}

/** A fit correction row plus its order and owner. */
export interface FitCorrectionRow {
  readonly id: string;
  readonly orderId: string;
  readonly ownerId: string;
  readonly position: number;
  readonly measurementKey: string;
  readonly deltaMm: number;
  readonly note: string | null;
  readonly appliedVersionId: string | null;
  readonly createdAt: string;
}

/** A design row plus its owner. */
export interface DesignRow extends Design {
  readonly ownerId: string;
  /** Stored photo object paths (`designs.photo_paths`). */
  readonly photoPaths?: readonly string[];
  /** Stored analysis state (`designs.analysis`). */
  readonly analysis?: DesignAnalysisState;
}

/** A pattern version row plus its owner. */
export interface VersionRow extends PatternVersion {
  readonly ownerId: string;
}

/** A pattern document row plus its owner; the repository changes it in place. The number of pieces is counted, not stored. */
export type PatternDocumentRow = {
  -readonly [K in Exclude<keyof PatternDocumentDetail, "pieceCount">]: PatternDocumentDetail[K];
} & {
  readonly ownerId: string;
};

/** A version of a pattern document plus its document and owner (rows are never changed). */
export interface PatternDocumentVersionRow extends PatternDocumentVersionDetail {
  readonly documentId: string;
  readonly ownerId: string;
}

/** A chat message row plus its owner. */
export interface ChatRow extends ChatRowFields {
  readonly ownerId: string;
  /** The patch of an assistant message. */
  readonly proposedPatch: unknown;
}

/** A size chart row with its edit trail (absent until saved). Without `ownerId` it is a system chart; the first system chart is the default. */
export interface ChartRow extends SizeChartResponse {
  readonly updatedAt?: string;
  readonly updatedBy?: string | null;
  /** Workshop that owns the chart (absent for a system chart). */
  readonly ownerId?: string;
  readonly labelling?: SizeLabelling;
  readonly sizeOrder?: readonly string[];
  readonly baseSize?: string;
  readonly edited?: Readonly<Record<string, readonly string[]>>;
}

/** A fabric calculation row plus its owner and the hash of its options. */
export interface FabricCalcRow extends FabricCalc {
  readonly ownerId: string;
  readonly optionsHash: string;
}

/** A cached fabric explanation plus its owner. */
export interface FabricExplanationRow extends FabricExplanation {
  readonly ownerId: string;
  readonly versionId: string;
  readonly catalogueHash: string;
}

/** Edit time of a seeded fabric or rule (the migration's insert time in the database). */
const SEEDED_AT = "1970-01-01T00:00:00.000Z";

/** A user as the admin list sees it: the profile row plus the sign-in data of auth.users. */
export interface UserRow {
  readonly id: string;
  readonly name: string | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly phoneVerifiedAt: string | null;
  readonly createdAt: string;
  readonly lastSignInAt: string | null;
  readonly locale: "ar" | "en";
  readonly role: "user" | "admin";
}

/** One row of admin_audit. */
export interface AuditRow {
  readonly who: string;
  readonly action: string;
  readonly target: string;
  readonly before: unknown;
  readonly after: unknown;
  readonly at: string;
}

/** The fake database. */
export interface MemoryStore {
  /** Client rows in insertion order. */
  clients: ClientRow[];
  /** Order rows in insertion order. */
  orders: OrderRow[];
  /** Order history rows in insertion order (oldest first). */
  orderEvents: OrderEventRow[];
  /** Users who lack the workshop `money` permission (tests of a team member; empty means everyone has it). */
  moneyDenied: Set<string>;
  /** Order payment rows in insertion order (voided ones stay, like the ledger). */
  orderPayments: OrderPaymentRow[];
  /** Order quotes in insertion order (one per order). */
  orderQuotes: OrderQuoteRow[];
  /** Price templates in insertion order. */
  priceTemplates: PriceTemplateRow[];
  /** Stock items in insertion order. */
  stockItems: StockItemRow[];
  /** Stock movements in insertion order (oldest first). */
  stockMovements: StockMovementRow[];
  /** Last order number handed out per owner; never goes back, so a deleted number is not reused. */
  orderCounters: Map<string, number>;
  /** Photo object paths per order id (the `orders.photo_paths` column). */
  orderPhotoPaths: Map<string, string[]>;
  /** Logged reports in insertion order (the fake of `workshop_reports`). */
  reports: ReportRow[];
  /** Last report sequence per `owner|year` (the fake of `workshop_report_counters`). */
  reportCounters: Map<string, number>;
  /** Fit corrections in insertion order. */
  fitCorrections: FitCorrectionRow[];
  /** Fitting photo paths per order id (`fit_front_path`, `fit_back_path`). */
  fitPhotoPaths: Map<string, { front?: string; back?: string }>;
  /** Measurement set rows in insertion order. */
  sets: SetRow[];
  /** Design rows in insertion order. */
  designs: DesignRow[];
  /** Pattern version rows in insertion order (written by the pattern version routes). */
  versions: VersionRow[];
  /** Pattern documents in insertion order. */
  patternDocuments: PatternDocumentRow[];
  /** Versions of the pattern documents in insertion order. */
  patternDocumentVersions: PatternDocumentVersionRow[];
  /** Chat messages in insertion order. */
  chats: ChatRow[];
  /** Size charts: system ones (no owner; the first is the default) and workshop ones. */
  sizeCharts: ChartRow[];
  /** The fabric catalogue; starts as the package's draft data, like the migration's seed. */
  fabrics: AdminFabric[];
  /** The recommendation rules; starts as the package's draft data. */
  fabricRules: AdminFabricRule[];
  /** Saved fabric calculations (written by the version fabric routes). */
  fabricCalcs: FabricCalcRow[];
  /** Cached fabric explanations (written by the recommend route with `explain=true`). */
  fabricExplanations: FabricExplanationRow[];
  /** Users the admin screens list (the fake of profiles joined with auth.users); an admin check reads `role` here. */
  users: UserRow[];
  /** Rows written to admin_audit, oldest first. */
  audit: AuditRow[];
  /** Profile rows by user id; a missing row means the account does not exist (or was deleted). */
  profiles: Map<string, Pick<Profile, "name" | "locale"> & { shareDesigns?: boolean }>;
  /** Workshop profile rows by owner id (one per workshop). */
  workshopProfiles: Map<string, WorkshopProfile>;
  /** Portfolio items in insertion order. */
  portfolioItems: PortfolioRowWithOwner[];
  /** Requests sent through public request links (the fake of `incoming_requests`). */
  incomingRequests: IncomingRequestRow[];
  /** Client approval links (the fake of `order_approvals`). */
  orderApprovals: OrderApprovalRow[];
  /** Users whose account was deleted: they have no profile any more even if their token is still valid. */
  deletedUsers: Set<string>;
}

/** A stored client approval link. */
export interface OrderApprovalRow {
  id: string;
  orderId: string;
  ownerId: string;
  tokenHash: string;
  snapshot: StoredApprovalSnapshot;
  status: "sent" | "opened" | "noted" | "approved" | "superseded";
  note: string | null;
  expiresAt: string;
  createdAt: string;
  openedAt: string | null;
  notedAt: string | null;
  approvedAt: string | null;
}

/** A stored incoming request. */
export interface IncomingRequestRow {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  piece: string;
  note: string | null;
  neededBy: string | null;
  measurements: Readonly<Record<string, number>> | null;
  photoPaths: string[];
  status: "new" | "accepted" | "declined";
  createdAt: string;
  expiresAt: string;
}

/** Optional sources of time and ids, so tests can be deterministic. */
export interface MemoryOptions {
  /** Current time (defaults to the real clock). */
  readonly now?: () => Date;
  /** New row id (defaults to a random UUID). */
  readonly newId?: () => string;
}

/**
 * Creates an empty fake database.
 *
 * @returns The store to pass to both memory repositories.
 */
export function createMemoryStore(): MemoryStore {
  return {
    clients: [],
    orders: [],
    orderEvents: [],
    moneyDenied: new Set<string>(),
    orderPayments: [],
    orderQuotes: [],
    priceTemplates: [],
    stockItems: [],
    stockMovements: [],
    orderCounters: new Map(),
    orderPhotoPaths: new Map(),
    reports: [],
    reportCounters: new Map(),
    fitCorrections: [],
    fitPhotoPaths: new Map(),
    sets: [],
    designs: [],
    versions: [],
    patternDocuments: [],
    patternDocumentVersions: [],
    chats: [],
    sizeCharts: [],
    fabrics: DRAFT_CATALOGUE.map((f) => ({ ...f, isDraft: DRAFT, updatedAt: SEEDED_AT, updatedBy: null })),
    fabricRules: DRAFT_RULES.map((r) => ({ ...r, isDraft: DRAFT, updatedAt: SEEDED_AT, updatedBy: null })),
    fabricCalcs: [],
    fabricExplanations: [],
    users: [],
    audit: [],
    profiles: new Map(),
    workshopProfiles: new Map(),
    portfolioItems: [],
    incomingRequests: [],
    orderApprovals: [],
    deletedUsers: new Set(),
  };
}

/**
 * Orders rows newest first with the id as tie-break, like `order by created_at desc, id desc`.
 *
 * @param rows - Rows to order.
 * @returns A new ordered array.
 */
export function newestFirst<T extends { createdAt: string; id: string }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) =>
    a.createdAt === b.createdAt ? b.id.localeCompare(a.id) : b.createdAt.localeCompare(a.createdAt),
  );
}

/**
 * A version as the API shows it: a deleted measurement set reads as null (ON DELETE SET NULL).
 *
 * @param store - Shared fake database.
 * @param row - Stored version.
 * @returns The public version.
 */
export function toVersion(store: MemoryStore, row: VersionRow): PatternVersion {
  const setExists = store.sets.some((set) => set.id === row.measurementSetId);
  // Parsing drops the owner (unknown keys are stripped).
  return patternVersionSchema.parse({ ...row, measurementSetId: setExists ? row.measurementSetId : null });
}
