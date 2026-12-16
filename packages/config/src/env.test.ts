import { describe, expect, it } from "vitest";
import {
  isRequestLinkPublic,
  loadAccountErasureConfig,
  loadBuildInfo,
  loadDatabaseUrl,
  loadAiConfig,
  loadPhoneConfig,
  loadPublicConfig,
  loadServerEnv,
} from "./env";
import { loadPaymentConfig } from "./payment";

const valid = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
};

const observability = { SENTRY_DSN: "https://key@o1.ingest.sentry.io/1", POSTHOG_KEY: "phc_test" };
const phoneSecret = { PHONE_HASH_SECRET: "s".repeat(32) };
const paymobKeys = {
  PAYMOB_SECRET_KEY: "sk",
  PAYMOB_PUBLIC_KEY: "pk",
  PAYMOB_HMAC_SECRET: "hmac",
  PAYMOB_INTEGRATION_ID_CARD: "1",
  PAYMOB_INTEGRATION_ID_WALLET: "2",
  PAYMOB_INTEGRATION_ID_KIOSK: "3",
};
const aiAndPaymob = {
  AI_PROVIDER: "anthropic",
  AI_MODEL_ANALYZE: "model",
  AI_MODEL_CHAT: "chat-model",
  AI_API_KEY: "key",
  PAYMENT_GATEWAY: "paymob",
  PAYMOB_MODE: "live",
  ...paymobKeys,
  ...observability,
  ...phoneSecret,
};

describe("loadServerEnv", () => {
  it("applies defaults for optional variables", () => {
    const env = loadServerEnv(valid);
    expect(env.APP_ENV).toBe("local");
    expect(env.PAYMOB_MODE).toBe("sandbox");
  });

  it("reads AUTH_GOOGLE_ENABLED as a boolean that defaults to false", () => {
    expect(loadServerEnv(valid).AUTH_GOOGLE_ENABLED).toBe(false);
    expect(loadServerEnv({ ...valid, AUTH_GOOGLE_ENABLED: "true" }).AUTH_GOOGLE_ENABLED).toBe(true);
  });

  it("lists every missing variable in one error", () => {
    expect(() => loadServerEnv({})).toThrow(/SUPABASE_URL.*SUPABASE_ANON_KEY/);
  });

  it("rejects an unknown environment name", () => {
    expect(() => loadServerEnv({ ...valid, APP_ENV: "qa" })).toThrow(/APP_ENV/);
  });

  it("starts without AI and Paymob variables outside production", () => {
    for (const APP_ENV of ["local", "ci", "preview", "staging"]) {
      expect(() => loadServerEnv({ ...valid, ...phoneSecret, APP_ENV })).not.toThrow();
    }
  });

  it("requires AI and Paymob variables in production", () => {
    expect(() => loadServerEnv({ ...valid, ...phoneSecret, APP_ENV: "production" })).toThrow(
      /AI_PROVIDER, AI_MODEL_ANALYZE, AI_MODEL_CHAT, AI_API_KEY, SENTRY_DSN, POSTHOG_KEY/,
    );
    expect(() => loadServerEnv({ ...valid, ...aiAndPaymob, APP_ENV: "production" })).not.toThrow();
  });
});

describe("payment configuration", () => {
  it("defaults to the fake gateway in sandbox mode with no Paymob key", () => {
    const env = loadServerEnv(valid);
    expect(env.PAYMENT_GATEWAY).toBe("fake");
    expect(env.PAYMOB_SECRET_KEY).toBeUndefined();
  });

  it("requires every Paymob key when the gateway is paymob", () => {
    expect(() => loadServerEnv({ ...valid, PAYMENT_GATEWAY: "paymob" })).toThrow(/PAYMOB_SECRET_KEY/);
    expect(() => loadServerEnv({ ...valid, PAYMENT_GATEWAY: "paymob", ...paymobKeys })).not.toThrow();
  });

  it("refuses the fake gateway and the Paymob sandbox in production", () => {
    const prod = { ...valid, ...aiAndPaymob, APP_ENV: "production" };
    expect(() => loadServerEnv({ ...prod, PAYMENT_GATEWAY: "fake" })).toThrow(/PAYMENT_GATEWAY/);
    expect(() => loadServerEnv({ ...prod, PAYMOB_MODE: "sandbox" })).toThrow(/PAYMOB_MODE/);
  });
});

describe("loadPaymentConfig", () => {
  it("returns the fake gateway with the dev secret when nothing is set", () => {
    const config = loadPaymentConfig({});
    expect(config).toMatchObject({ gateway: "fake", appUrl: "http://localhost:3000" });
  });

  it("returns the Paymob settings and names missing variables without values", () => {
    const config = loadPaymentConfig({ PAYMENT_GATEWAY: "paymob", ...paymobKeys });
    expect(config).toMatchObject({ gateway: "paymob", mode: "sandbox", integrationIds: { kiosk: "3" } });
    expect(() => loadPaymentConfig({ PAYMENT_GATEWAY: "paymob", PAYMOB_SECRET_KEY: "topsecret" })).toThrow(
      /PAYMOB_PUBLIC_KEY/,
    );
    expect(() => loadPaymentConfig({ PAYMENT_GATEWAY: "nope" })).toThrow(/PAYMENT_GATEWAY/);
  });
});

describe("loadBuildInfo", () => {
  it("defaults to local, dev and unknown", () => {
    expect(loadBuildInfo({})).toEqual({ environment: "local", version: "dev", gitSha: "unknown" });
  });

  it("prefers GIT_SHA over the Vercel commit SHA", () => {
    expect(loadBuildInfo({ GIT_SHA: "own", VERCEL_GIT_COMMIT_SHA: "vercel" }).gitSha).toBe("own");
  });

  it("falls back to the Vercel commit SHA", () => {
    const info = loadBuildInfo({ APP_ENV: "staging", VERCEL_GIT_COMMIT_SHA: "vercel" });
    expect(info).toMatchObject({ environment: "staging", gitSha: "vercel" });
  });
});

describe("observability variables", () => {
  it("are optional locally and default the PostHog host to the US region", () => {
    const env = loadServerEnv(valid);
    expect(env.SENTRY_DSN).toBeUndefined();
    expect(env.POSTHOG_KEY).toBeUndefined();
    expect(env.POSTHOG_HOST).toBe("https://us.i.posthog.com");
  });

  it("are required in production", () => {
    expect(() =>
      loadServerEnv({ ...valid, ...aiAndPaymob, SENTRY_DSN: undefined, APP_ENV: "production" }),
    ).toThrow(/SENTRY_DSN/);
  });
});

describe("loadPublicConfig", () => {
  it("returns the browser-safe subset with release from the git SHA", () => {
    const config = loadPublicConfig({ ...observability, APP_ENV: "staging", GIT_SHA: "abc" });
    expect(config).toEqual({
      sentryDsn: observability.SENTRY_DSN,
      posthogKey: "phc_test",
      posthogHost: "https://us.i.posthog.com",
      appEnv: "staging",
      release: "abc",
      supabaseUrl: undefined,
      supabaseAnonKey: undefined,
      authGoogleEnabled: false,
      requestLinkPublicEnabled: true,
    });
  });

  it("never returns secrets", () => {
    const config = loadPublicConfig({ ...valid, ...aiAndPaymob, AI_API_KEY: "SECRET-AI" });
    expect(JSON.stringify(config)).not.toMatch(/SECRET-AI|service|pay/);
    expect(Object.keys(config).sort((a, b) => a.localeCompare(b))).toEqual([
      "appEnv",
      "authGoogleEnabled",
      "posthogHost",
      "posthogKey",
      "release",
      "requestLinkPublicEnabled",
      "sentryDsn",
      "supabaseAnonKey",
      "supabaseUrl",
    ]);
  });

  it("serves public request links everywhere except production, unless the flag says otherwise", () => {
    expect(isRequestLinkPublic({})).toBe(true);
    expect(isRequestLinkPublic({ APP_ENV: "staging" })).toBe(true);
    expect(isRequestLinkPublic({ APP_ENV: "production" })).toBe(false);
    expect(isRequestLinkPublic({ APP_ENV: "production", REQUEST_LINK_PUBLIC_ENABLED: "true" })).toBe(true);
    expect(isRequestLinkPublic({ APP_ENV: "local", REQUEST_LINK_PUBLIC_ENABLED: "false" })).toBe(false);
    expect(loadPublicConfig({ APP_ENV: "production" }).requestLinkPublicEnabled).toBe(false);
    expect(loadServerEnv({ ...valid, REQUEST_LINK_PUBLIC_ENABLED: "true" }).REQUEST_LINK_PUBLIC_ENABLED).toBe(
      true,
    );
  });

  it("passes the public Supabase URL and anon key but never the service role key", () => {
    const config = loadPublicConfig({ ...valid, AUTH_GOOGLE_ENABLED: "true" });
    expect(config).toMatchObject({
      supabaseUrl: valid.SUPABASE_URL,
      supabaseAnonKey: "anon",
      authGoogleEnabled: true,
    });
    expect(JSON.stringify(config)).not.toContain("service");
  });

  it("is empty-safe when nothing is configured", () => {
    const config = loadPublicConfig({});
    expect(config.sentryDsn).toBeUndefined();
    expect(config.appEnv).toBe("local");
  });
});

describe("loadDatabaseUrl", () => {
  it("returns the URL when set and undefined when empty or missing", () => {
    expect(loadDatabaseUrl({ DATABASE_URL: "postgresql://api_app:pw@127.0.0.1:54322/postgres" })).toContain(
      "api_app",
    );
    expect(loadDatabaseUrl({ DATABASE_URL: "" })).toBeUndefined();
    expect(loadDatabaseUrl({})).toBeUndefined();
  });

  it("is optional in the validated server env", () => {
    expect(loadServerEnv(valid).DATABASE_URL).toBeUndefined();
    expect(loadServerEnv({ ...valid, DATABASE_URL: "postgresql://x" }).DATABASE_URL).toBe("postgresql://x");
  });
});

describe("phone configuration", () => {
  const secret = "s".repeat(32);

  it("works locally without the secret and defaults to the ten test numbers", () => {
    const config = loadPhoneConfig({ APP_ENV: "local" });
    expect(config.hashSecret).toBeUndefined();
    expect(config.testNumbers).toHaveLength(10);
    expect(config.testOnly).toBe(true);
  });

  it.each(["staging", "preview", "production"])("requires the secret in %s", (APP_ENV) => {
    expect(() => loadPhoneConfig({ APP_ENV })).toThrow(/PHONE_HASH_SECRET/);
    expect(() => loadServerEnv({ ...valid, ...aiAndPaymob, PHONE_HASH_SECRET: undefined, APP_ENV })).toThrow(
      /PHONE_HASH_SECRET/,
    );
    expect(loadPhoneConfig({ APP_ENV, PHONE_HASH_SECRET: secret }).hashSecret).toBe(secret);
  });

  it("refuses a short secret", () => {
    expect(() => loadPhoneConfig({ APP_ENV: "local", PHONE_HASH_SECRET: "short" })).toThrow(
      /PHONE_HASH_SECRET/,
    );
  });

  it("reads a custom test list and refuses it in production", () => {
    const config = loadPhoneConfig({
      APP_ENV: "staging",
      PHONE_HASH_SECRET: secret,
      PHONE_TEST_NUMBERS: "+201000000001, +201000000002",
    });
    expect(config.testNumbers).toEqual(["+201000000001", "+201000000002"]);
    expect(() =>
      loadPhoneConfig({
        APP_ENV: "production",
        PHONE_HASH_SECRET: secret,
        PHONE_TEST_NUMBERS: "+201000000001",
      }),
    ).toThrow(/PHONE_TEST_NUMBERS/);
    expect(loadPhoneConfig({ APP_ENV: "production", PHONE_HASH_SECRET: secret }).testOnly).toBe(false);
  });

  it("refuses numbers that are not E.164", () => {
    expect(() => loadPhoneConfig({ APP_ENV: "local", PHONE_TEST_NUMBERS: "01000000001" })).toThrow(
      /PHONE_TEST_NUMBERS/,
    );
  });
});

describe("account erasure configuration", () => {
  const posthog = { POSTHOG_PERSONAL_API_KEY: "phx_test", POSTHOG_PROJECT_ID: "123" };

  it("has no PostHog credentials by default", () => {
    expect(loadAccountErasureConfig({ ...valid }).posthog).toBeUndefined();
    expect(loadServerEnv(valid).POSTHOG_PERSONAL_API_KEY).toBeUndefined();
  });

  it("reads the Supabase admin access and the PostHog pair with the default host", () => {
    const config = loadAccountErasureConfig({ ...valid, ...posthog });
    expect(config.supabaseUrl).toBe(valid.SUPABASE_URL);
    expect(config.serviceRoleKey).toBe("service");
    expect(config.posthog).toEqual({
      host: "https://us.i.posthog.com",
      personalApiKey: "phx_test",
      projectId: "123",
    });
  });

  it.each([{ POSTHOG_PERSONAL_API_KEY: "phx_test" }, { POSTHOG_PROJECT_ID: "123" }])(
    "refuses only one of the two PostHog variables %j",
    (only) => {
      expect(() => loadAccountErasureConfig({ ...valid, ...only })).toThrow(/POSTHOG/);
      expect(() => loadServerEnv({ ...valid, ...only })).toThrow(/POSTHOG/);
    },
  );

  it("accepts the pair in the server environment", () => {
    expect(loadServerEnv({ ...valid, ...posthog }).POSTHOG_PROJECT_ID).toBe("123");
  });
});

describe("AI configuration (decision 337)", () => {
  it("defaults to the fake provider outside production", () => {
    expect(loadServerEnv(valid).AI_PROVIDER).toBe("fake");
    expect(loadAiConfig({})).toEqual({
      provider: "fake",
      analyzeModel: "fake",
      chatModel: "fake",
      apiKey: undefined,
    });
  });

  it("refuses the fake provider in production", () => {
    expect(() =>
      loadServerEnv({ ...valid, ...aiAndPaymob, AI_PROVIDER: "fake", APP_ENV: "production" }),
    ).toThrow(/AI_PROVIDER/);
  });

  it("switches provider by env only", () => {
    const google = loadAiConfig({ ...aiAndPaymob, AI_PROVIDER: "google" });
    expect(google).toEqual({
      provider: "google",
      analyzeModel: "model",
      chatModel: "chat-model",
      apiKey: "key",
    });
  });

  it("requires models and a key for a real provider", () => {
    expect(() => loadAiConfig({ AI_PROVIDER: "anthropic" })).toThrow(
      /AI_MODEL_ANALYZE, AI_MODEL_CHAT, AI_API_KEY/,
    );
    expect(() => loadAiConfig({ AI_PROVIDER: "openai" })).toThrow(/AI_PROVIDER/);
  });
});
