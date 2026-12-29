/** Repositories used when DATABASE_URL is not configured: every call fails, so the API never falls back to memory silently. */
import type { UnsupportedFeatureRepository } from "../../ports/unsupported-feature-repository";
import type { AiUsageRepository } from "../../ports/ai-usage-repository";
import type { AdminRepository } from "../../ports/admin-repository";
import type { AccountAudit } from "../../ports/account-audit";
import type { ClientRepository } from "../../ports/client-repository";
import type { OrderPaymentReportRepository } from "../../ports/order-payment-report-repository";
import type { WorkshopHomeRepository } from "../../ports/workshop-home-repository";
import type { OrderPaymentRepository } from "../../ports/order-payment-repository";
import type { PortfolioRepository } from "../../ports/portfolio-repository";
import type { ReportRepository } from "../../ports/report-repository";
import type { StockRepository } from "../../ports/stock-repository";
import type { QuoteRepository } from "../../ports/quote-repository";
import type { IncomingRequestRepository } from "../../ports/incoming-request-repository";
import type { OrderApprovalRepository } from "../../ports/order-approval-repository";
import type { WorkshopProfileRepository } from "../../ports/workshop-profile-repository";
import type { FitCorrectionRepository } from "../../ports/fit-correction-repository";
import type { OrderRepository } from "../../ports/order-repository";
import type { DesignRepository } from "../../ports/design-repository";
import type { ChatRepository } from "../../ports/chat-repository";
import type { PatternVersionRepository } from "../../ports/pattern-version-repository";
import type { PatternDocumentRepository } from "../../ports/pattern-document-repository";
import type { MeasurementSetRepository } from "../../ports/measurement-set-repository";
import type { FabricCalcRepository } from "../../ports/fabric-calc-repository";
import type { FabricExplanationRepository } from "../../ports/fabric-explanation-repository";
import type { FabricRepository, FabricRuleRepository } from "../../ports/fabric-repository";
import type { SizeChartRepository } from "../../ports/size-chart-repository";
import type { ProfileRepository } from "../../ports/profile-repository";
import type { PhoneVerificationRepository } from "../../ports/phone-verification-repository";
import type { PlanLimits } from "../../ports/plan-limits";
import type { BillingRepository } from "../../ports/billing-repository";
import type { TrialEligibility } from "../../ports/trial-eligibility";

/** The repositories and ports that need the database. */
export interface Repositories {
  readonly clients: ClientRepository;
  readonly orders: OrderRepository;
  readonly fitCorrections: FitCorrectionRepository;
  readonly orderPayments: OrderPaymentRepository;
  readonly orderPaymentReports: OrderPaymentReportRepository;
  readonly workshopHome: WorkshopHomeRepository;
  readonly reports: ReportRepository;
  readonly stock: StockRepository;
  readonly quotes: QuoteRepository;
  readonly workshopProfiles: WorkshopProfileRepository;
  readonly portfolio: PortfolioRepository;
  readonly incomingRequests: IncomingRequestRepository;
  readonly orderApprovals: OrderApprovalRepository;
  readonly designs: DesignRepository;
  readonly versions: PatternVersionRepository;
  readonly patternDocuments: PatternDocumentRepository;
  readonly chat: ChatRepository;
  readonly measurementSets: MeasurementSetRepository;
  readonly sizeCharts: SizeChartRepository;
  readonly fabrics: FabricRepository;
  readonly fabricRules: FabricRuleRepository;
  readonly fabricCalcs: FabricCalcRepository;
  readonly fabricExplanations: FabricExplanationRepository;
  readonly phoneVerification: PhoneVerificationRepository;
  readonly trialEligibility: TrialEligibility;
  readonly billing: BillingRepository;
  readonly planLimits: PlanLimits;
  readonly profiles: ProfileRepository;
  readonly accountAudit: AccountAudit;
  readonly admin: AdminRepository;
  readonly aiUsage: AiUsageRepository;
  readonly unsupportedFeatures: UnsupportedFeatureRepository;
}

/**
 * Creates a function that always rejects with a configuration error (reported as INTERNAL_ERROR).
 *
 * @returns A rejecting function.
 */
function failing(): () => Promise<never> {
  return () => Promise.reject(new Error("DATABASE_URL is not configured"));
}

/**
 * A stock repository whose every method fails.
 *
 * @returns The rejecting stock repository.
 */
function rejectingStock(): StockRepository {
  return {
    list: failing(),
    get: failing(),
    create: failing(),
    update: failing(),
    remove: failing(),
    addMovement: failing(),
    listMovements: failing(),
    listUses: failing(),
    canSeeMoney: failing(),
  };
}

/**
 * A quote repository whose every method fails.
 *
 * @returns The rejecting quote repository.
 */
function rejectingQuotes(): QuoteRepository {
  return {
    get: failing(),
    save: failing(),
    listTemplates: failing(),
    createTemplate: failing(),
    removeTemplate: failing(),
    listSimilar: failing(),
    listDelivered: failing(),
    canSeeMoney: failing(),
  };
}

/**
 * The size chart repository whose every method rejects.
 *
 * @returns Rejecting size chart repository.
 */
function rejectingSizeCharts(): SizeChartRepository {
  return {
    getDefault: failing(),
    getDefaultRecord: failing(),
    replaceDefault: failing(),
    listWorkshop: failing(),
    getWorkshop: failing(),
    createWorkshop: failing(),
    replaceWorkshop: failing(),
    removeWorkshop: failing(),
  };
}

/**
 * The incoming request repository whose every method rejects.
 *
 * @returns Rejecting incoming request repository.
 */
function rejectingIncomingRequests(): IncomingRequestRepository {
  return {
    create: failing(),
    listExpired: failing(),
    deleteMany: failing(),
    listForOwner: failing(),
    getForOwner: failing(),
    decline: failing(),
    accept: failing(),
  };
}

/**
 * The order approval repository whose every method rejects.
 *
 * @returns Rejecting order approval repository.
 */
function rejectingOrderApprovals(): OrderApprovalRepository {
  return {
    create: failing(),
    open: failing(),
    approve: failing(),
    addNote: failing(),
    read: failing(),
    createChangeRequest: failing(),
  };
}

/**
 * The client repository whose every method rejects.
 *
 * @returns Rejecting client repository.
 */
function rejectingClients(): ClientRepository {
  return {
    create: failing(),
    list: failing(),
    count: failing(),
    get: failing(),
    update: failing(),
    remove: failing(),
    existingPhones: failing(),
    importMany: failing(),
  };
}

/**
 * The workshop profile repository whose every method rejects.
 *
 * @returns Rejecting workshop profile repository.
 */
function rejectingWorkshopProfiles(): WorkshopProfileRepository {
  return { get: failing(), create: failing(), update: failing(), stats: failing(), publicBySlug: failing() };
}

/**
 * The portfolio repository whose every method rejects.
 *
 * @returns Rejecting portfolio repository.
 */
function rejectingPortfolio(): PortfolioRepository {
  return {
    list: failing(),
    add: failing(),
    remove: failing(),
    reorder: failing(),
    candidates: failing(),
    publicBySlug: failing(),
  };
}

/**
 * The pattern document repository whose every method rejects.
 *
 * @returns Rejecting pattern document repository.
 */
function rejectingPatternDocuments(): PatternDocumentRepository {
  return {
    create: failing(),
    list: failing(),
    get: failing(),
    replace: failing(),
    remove: failing(),
    listVersions: failing(),
    getVersion: failing(),
    keepVersion: failing(),
    removeVersion: failing(),
  };
}

/**
 * An order repository whose every method fails.
 *
 * @returns The rejecting order repository.
 */
function rejectingOrders(): OrderRepository {
  return {
    create: failing(),
    list: failing(),
    get: failing(),
    update: failing(),
    remove: failing(),
    listEvents: failing(),
    recordMessage: failing(),
    canEdit: failing(),
    getPhotoPaths: failing(),
    setPhotoPaths: failing(),
  };
}

/**
 * A fit correction repository whose every method fails.
 *
 * @returns The rejecting fit correction repository.
 */
function rejectingFitCorrections(): FitCorrectionRepository {
  return {
    list: failing(),
    replacePending: failing(),
    apply: failing(),
    recentForClient: failing(),
    getPhotoPaths: failing(),
    setPhotoPath: failing(),
  };
}

/**
 * Creates repositories whose every method rejects.
 *
 * @returns Rejecting client and measurement set repositories.
 */
export function createRejectingRepositories(): Repositories {
  return {
    clients: rejectingClients(),
    orders: rejectingOrders(),
    fitCorrections: rejectingFitCorrections(),
    orderPayments: { create: failing(), list: failing(), void: failing() },
    orderPaymentReports: { listPayments: failing(), collected: failing(), openOrders: failing() },
    workshopHome: { counts: failing(), appointmentsOn: failing(), canSeeMoney: failing() },
    reports: { can: failing(), clientLedger: failing(), issue: failing(), list: failing(), get: failing() },
    stock: rejectingStock(),
    quotes: rejectingQuotes(),
    workshopProfiles: rejectingWorkshopProfiles(),
    portfolio: rejectingPortfolio(),
    incomingRequests: rejectingIncomingRequests(),
    orderApprovals: rejectingOrderApprovals(),
    designs: {
      create: failing(),
      list: failing(),
      get: failing(),
      rename: failing(),
      remove: failing(),
      getPhotoPaths: failing(),
      setPhotoPaths: failing(),
      getAnalysis: failing(),
      setAnalysis: failing(),
    },
    versions: { appendVersion: failing(), list: failing(), get: failing() },
    patternDocuments: rejectingPatternDocuments(),
    chat: { list: failing(), addExchange: failing(), get: failing(), markApplied: failing() },
    measurementSets: {
      create: failing(),
      list: failing(),
      get: failing(),
      update: failing(),
      remove: failing(),
    },
    sizeCharts: rejectingSizeCharts(),
    fabrics: { list: failing(), create: failing(), update: failing(), remove: failing() },
    fabricRules: { list: failing(), create: failing(), update: failing(), remove: failing() },
    fabricCalcs: { save: failing(), latest: failing() },
    fabricExplanations: { find: failing(), save: failing() },
    phoneVerification: { status: failing(), attempt: failing(), confirm: failing() },
    trialEligibility: { isEligible: failing() },
    planLimits: { limits: failing() },
    billing: { summary: failing(), grantTrial: failing(), listProducts: failing() },
    profiles: { get: failing(), update: failing() },
    accountAudit: { recordDeleted: failing() },
    admin: {
      stats: failing(),
      list: failing(),
      get: failing(),
      listSharedDesigns: failing(),
      listUnsupportedFeatures: failing(),
    },
    aiUsage: { record: failing(), countToday: failing() },
    unsupportedFeatures: { recordMany: failing() },
  };
}
