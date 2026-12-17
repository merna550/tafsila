import { describe, expect, it } from "vitest";
import { scrubEvent } from "./scrub-event";

describe("scrubEvent", () => {
  it("keeps only the user id", () => {
    const event = scrubEvent({ user: { id: "u1", email: "a@b.c", phone: "010", ip_address: "ip" } });
    expect(event.user).toEqual({ id: "u1" });
  });

  it("drops the user when there is no id", () => {
    expect(scrubEvent({ user: { email: "a@b.c" } }).user).toBeUndefined();
  });

  it("removes bodies, cookies, headers and query strings from the request", () => {
    const event = scrubEvent({
      request: {
        url: "/api/x",
        method: "POST",
        data: { bust: 90 },
        cookies: { a: "b" },
        headers: { cookie: "x" },
        query_string: "a=1",
      },
    });
    expect(event.request).toEqual({ url: "/api/x", method: "POST" });
  });

  it("masks phone-shaped text in the kept URL", () => {
    const event = scrubEvent({ request: { url: "/x?p=+201012345678", method: "GET" } });
    expect(event.request).toEqual({ url: "/x?p=[phone]", method: "GET" });
  });

  it("leaves events without user or request alone", () => {
    expect(scrubEvent({})).toEqual({});
  });
});

describe("SENTRY_PRIVACY_OPTIONS", () => {
  it("disables automatic collection of personal data and scrubs on send", async () => {
    const { SENTRY_PRIVACY_OPTIONS } = await import("./scrub-event");
    expect(SENTRY_PRIVACY_OPTIONS.dataCollection.userInfo).toBe(false);
    expect(SENTRY_PRIVACY_OPTIONS.dataCollection.cookies).toBe(false);
    expect(SENTRY_PRIVACY_OPTIONS.dataCollection.httpBodies).toEqual([]);
    expect(SENTRY_PRIVACY_OPTIONS.beforeSend({ user: { id: "u", email: "e" } }).user).toEqual({ id: "u" });
  });

  it("masks the token of an approval link in the page and the API path", () => {
    const token = "AbCdEfGhIjKlMnOpQrStUv";
    const page = scrubEvent({ request: { url: `https://x.test/en/a/${token}?x=1`, method: "GET" } });
    const api = scrubEvent({ request: { url: `/api/public/approvals/${token}/approve`, method: "POST" } });
    expect(JSON.stringify([page, api])).not.toContain(token);
    expect(api.request).toEqual({ url: "/api/public/approvals/[token]/approve", method: "POST" });
  });

  it("masks approval tokens in breadcrumbs, the transaction, tags, contexts and extra", () => {
    const token = "AbCdEfGhIjKlMnOpQrStUv";
    const event = scrubEvent({
      breadcrumbs: [
        { category: "navigation", data: { from: `/a/${token}`, to: `/en/a/${token}` } },
        { category: "fetch", data: { url: `/api/public/approvals/${token}/note` } },
      ],
      transaction: `/a/${token}`,
      tags: { url: `https://x.test/a/${token}` },
      contexts: { page: { path: `/approvals/${token}` } },
      extra: { last: [`/a/${token}`] },
    });
    expect(JSON.stringify(event)).not.toContain(token);
    expect(event.transaction).toBe("/a/[token]");
    expect(event.breadcrumbs).toEqual([
      { category: "navigation", data: { from: "/a/[token]", to: "/en/a/[token]" } },
      { category: "fetch", data: { url: "/api/public/approvals/[token]/note" } },
    ]);
  });

  it("leaves events without these fields untouched", () => {
    expect(scrubEvent({ transaction: "/api/me" })).toEqual({ transaction: "/api/me" });
  });
});
