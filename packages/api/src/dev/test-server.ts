/**
 * Throwaway API for `pnpm api:test`: real routes, a local key pair instead of Supabase, a random port.
 * Prints one JSON line `{"baseUrl","accessToken"}` on stdout. `--break=health` makes /api/health answer 500
 * (used only to prove that the Newman run catches a broken route).
 */
import { serve } from "@hono/node-server";
import type { AddressInfo } from "node:net";
import { createApp } from "../app";
import { createContainer } from "../container";
import { createMemoryBilling } from "../adapters/memory/billing-repository";
import { createMemoryAccountDeletion } from "../adapters/memory/account-deletion";
import { createMemoryAiUsageRepository } from "../adapters/memory/ai-usage-repository";
import { createMemoryUnsupportedFeatures } from "../adapters/memory/unsupported-feature-repository";
import { createMemoryPhotoDownloader } from "../adapters/memory/photo-downloader";
import { createMemoryPhotoStorage } from "../adapters/memory/photo-storage";
import { createMemoryProfileRepository } from "../adapters/memory/profile-repository";
import { createMemoryChatRepository } from "../adapters/memory/chat-repository";
import { createMemoryClientRepository } from "../adapters/memory/client-repository";
import { createMemoryOrderPaymentReportRepository } from "../adapters/memory/order-payment-report-repository";
import { createMemoryWorkshopHomeRepository } from "../adapters/memory/workshop-home-repository";
import { createMemoryOrderPaymentRepository } from "../adapters/memory/order-payment-repository";
import { createMemoryPortfolioRepository } from "../adapters/memory/portfolio-repository";
import { createMemoryReportRepository } from "../adapters/memory/report-repository";
import { createMemoryStockRepository } from "../adapters/memory/stock-repository";
import { createMemoryQuoteRepository } from "../adapters/memory/quote-repository";
import { createMemoryWorkshopProfileRepository } from "../adapters/memory/workshop-profile-repository";
import { createMemoryOrderApprovalRepository } from "../adapters/memory/order-approval-repository";
import { createMemoryFitCorrectionRepository } from "../adapters/memory/fit-correction-repository";
import { createMemoryOrderRepository } from "../adapters/memory/order-repository";
import { createMemoryDesignRepository } from "../adapters/memory/design-repository";
import { createMemoryPatternVersionRepository } from "../adapters/memory/pattern-version-repository";
import { createMemoryPatternDocumentRepository } from "../adapters/memory/pattern-document-repository";
import { createMemoryMeasurementSetRepository } from "../adapters/memory/measurement-set-repository";
import { createMemoryFabricCalcRepository } from "../adapters/memory/fabric-calc-repository";
import { createMemoryFabricExplanationRepository } from "../adapters/memory/fabric-explanation-repository";
import {
  createMemoryFabricRepository,
  createMemoryFabricRuleRepository,
} from "../adapters/memory/fabric-repository";
import { createMemorySizeChartRepository } from "../adapters/memory/size-chart-repository";
import { createMemoryStore } from "../adapters/memory/memory-store";
import { createMemoryPhoneOtp } from "../adapters/memory/phone-otp";
import { createMemoryPhoneVerification } from "../adapters/memory/phone-verification-repository";
import { createHmacPhoneHasher } from "../adapters/system/hmac-phone-hasher";
import { createJwksTokenVerifier } from "../adapters/supabase/jwks-token-verifier";
import { demoSizeChart } from "@tafsila/test-fixtures";
import { createTestAuthKeys, TEST_SUPABASE_URL } from "../test-support/auth-keys";

const HTTP_SERVER_ERROR = 500;
const keys = await createTestAuthKeys();
const store = createMemoryStore();
store.sizeCharts.push({ id: "00000000-0000-4000-8000-0000000000d1", name: "Demo", sizes: demoSizeChart });
const deletion = createMemoryAccountDeletion(store);
const phones = createMemoryPhoneVerification({ now: () => new Date() });
const photos = createMemoryPhotoStorage(deletion.objects);
const orderPhotos = createMemoryPhotoStorage(deletion.objects);
const billing = createMemoryBilling({ clock: { now: () => new Date() }, phones, chatPerDesign: 10 });
const app = createApp(
  createContainer({
    appInfo: { environment: "test", version: "test", gitSha: "test" },
    clients: createMemoryClientRepository(store),
    orders: createMemoryOrderRepository(store),
    fitCorrections: createMemoryFitCorrectionRepository(store),
    orderApprovals: createMemoryOrderApprovalRepository(store),
    orderPayments: createMemoryOrderPaymentRepository(store),
    orderPaymentReports: createMemoryOrderPaymentReportRepository(store),
    workshopHome: createMemoryWorkshopHomeRepository(store),
    reports: createMemoryReportRepository(store),
    stock: createMemoryStockRepository(store),
    quotes: createMemoryQuoteRepository(store),
    workshopProfiles: createMemoryWorkshopProfileRepository(store),
    portfolio: createMemoryPortfolioRepository(store),
    designs: createMemoryDesignRepository(store),
    versions: createMemoryPatternVersionRepository(store),
    patternDocuments: createMemoryPatternDocumentRepository(store),
    chat: createMemoryChatRepository(store),
    measurementSets: createMemoryMeasurementSetRepository(store),
    sizeCharts: createMemorySizeChartRepository(store),
    fabrics: createMemoryFabricRepository(store),
    fabricRules: createMemoryFabricRuleRepository(store),
    fabricCalcs: createMemoryFabricCalcRepository(store),
    fabricExplanations: createMemoryFabricExplanationRepository(store),
    profiles: createMemoryProfileRepository(store),
    accountDeleter: deletion.accountDeleter,
    userFilesRemover: deletion.userFilesRemover,
    identityEraser: deletion.identityEraser,
    accountAudit: deletion.accountAudit,
    // Newman cannot PUT a file to a signed URL, so asking for upload URLs also stores the object (the browser's upload).
    photoStorage: {
      ...photos,
      createUploadUrls: (paths) => {
        for (const path of paths) photos.put(path);
        return photos.createUploadUrls(paths);
      },
    },
    orderPhotoStorage: {
      ...orderPhotos,
      createUploadUrls: (paths) => {
        for (const path of paths) orderPhotos.put(path);
        return orderPhotos.createUploadUrls(paths);
      },
    },
    photoDownloader: createMemoryPhotoDownloader(),
    aiUsage: createMemoryAiUsageRepository(),
    unsupportedFeatures: createMemoryUnsupportedFeatures(),
    phoneOtp: createMemoryPhoneOtp(),
    phoneHasher: createHmacPhoneHasher("postman-newman-phone-secret-0123456789"),
    phoneVerification: phones,
    trialEligibility: phones,
    billing,
    planLimits: billing,
    phoneRules: { testOnly: true, testNumbers: ["+201000000005"] },
    tokenVerifier: createJwksTokenVerifier({ supabaseUrl: TEST_SUPABASE_URL, keys: keys.keys }),
  }),
);
const breakHealth = process.argv.includes("--break=health");

const server = serve(
  {
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request) =>
      breakHealth && new URL(request.url).pathname === "/api/health"
        ? new Response("broken on purpose", { status: HTTP_SERVER_ERROR })
        : app.fetch(request),
  },
  (info: AddressInfo) => {
    const baseUrl = "http://127.0.0.1:" + String(info.port);
    void keys.sign({ role: "user" }).then((accessToken) => {
      process.stdout.write(JSON.stringify({ baseUrl, accessToken }) + "\n");
    });
  },
);
process.on("SIGTERM", () => server.close(() => process.exit(0)));
