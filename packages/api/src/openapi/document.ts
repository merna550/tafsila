/** Builds the OpenAPI document from the real routes, with every dependency fixed so the output is byte-stable. */
import { createFakePaymentGateway, type FakePaymentConfig } from "../adapters/fake-payment/fake-gateway";
import { createNoopAnalytics } from "../adapters/noop/noop-analytics";
import { createNoopIdentityEraser } from "../adapters/noop/noop-identity-eraser";
import { createNoopErrorReporter } from "../adapters/noop/noop-error-reporter";
import { createRejectingTokenVerifier } from "../adapters/supabase/jwks-token-verifier";
import { createRejectingRepositories } from "../adapters/supabase/rejecting-repositories";
import { createFakeAi } from "@tafsila/ai";
import { loadJobsConfig, loadPaymentConfig } from "@tafsila/config";
import { createInlineJobQueue } from "../adapters/memory/inline-job-queue";
import { createMemoryPhotoDownloader } from "../adapters/memory/photo-downloader";
import { createMemoryPhotoStorage } from "../adapters/memory/photo-storage";
import { createMemoryPhoneOtp } from "../adapters/memory/phone-otp";
import { createRejectingPhoneHasher } from "../adapters/system/hmac-phone-hasher";
import { createApp } from "../app";
import type { Container } from "../container";
import { OPENAPI_DOCUMENT_CONFIG } from "./document-config";

/** Container used only to read the route definitions; nothing is ever called. */
const DOCUMENT_CONTAINER: Container = {
  clock: { now: () => new Date(0) },
  appInfo: { environment: "local", version: "dev", gitSha: "unknown" },
  errorReporter: createNoopErrorReporter(),
  analytics: createNoopAnalytics(),
  tokenVerifier: createRejectingTokenVerifier(),
  ...createRejectingRepositories(),
  phoneOtp: createMemoryPhoneOtp(),
  phoneHasher: createRejectingPhoneHasher(),
  phoneRules: { testOnly: true, testNumbers: [] },
  accountDeleter: { deleteUser: () => Promise.resolve() },
  userFilesRemover: { removeAll: () => Promise.resolve() },
  identityEraser: createNoopIdentityEraser(),
  photoStorage: createMemoryPhotoStorage(),
  orderPhotoStorage: createMemoryPhotoStorage(),
  requestPhotoStorage: createMemoryPhotoStorage(),
  requestLinkPublicEnabled: true,
  appUrl: "https://tafsila.example",
  photoDownloader: createMemoryPhotoDownloader(),
  jobsConfig: loadJobsConfig({}),
  jobQueue: createInlineJobQueue(() => Promise.resolve()),
  inngest: undefined,
  aiDeps: () => createFakeAi(),
  paymentGateway: createFakePaymentGateway(loadPaymentConfig({}) as FakePaymentConfig, () => undefined),
};

/**
 * Builds the OpenAPI 3.1 document of the whole API.
 *
 * @returns The document object.
 */
export function buildOpenApiDocument(): object {
  return createApp(DOCUMENT_CONTAINER).getOpenAPI31Document(OPENAPI_DOCUMENT_CONFIG);
}

/**
 * Serialises the document exactly as it is committed.
 *
 * @returns Pretty-printed JSON ending with a newline.
 */
export function renderOpenApiDocument(): string {
  return JSON.stringify(buildOpenApiDocument(), null, 2) + "\n";
}
