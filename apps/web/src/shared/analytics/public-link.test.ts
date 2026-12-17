import { describe, expect, it } from "vitest";
import { isPublicLinkPath, maskEventProperties } from "./analytics";

const TOKEN = "AbCdEfGhIjKlMnOpQrStUv";

describe("analytics on public link pages", () => {
  it("recognises the approval and request pages in both languages", () => {
    for (const path of [`/a/${TOKEN}`, `/en/a/${TOKEN}`, "/w/pro-workshop", "/en/w/pro-workshop"]) {
      expect(isPublicLinkPath(path)).toBe(true);
    }
  });

  it("leaves the rest of the app tracked", () => {
    for (const path of ["/", "/en", "/orders", "/en/dev/workshop", "/about/a"]) {
      expect(isPublicLinkPath(path)).toBe(false);
    }
  });

  it("masks the token in url, path and referrer properties", () => {
    const masked = maskEventProperties({
      $current_url: `https://x.test/a/${TOKEN}`,
      $pathname: `/en/a/${TOKEN}`,
      $referrer: `https://x.test/a/${TOKEN}`,
      count: 3,
    });
    expect(JSON.stringify(masked)).not.toContain(TOKEN);
    expect(masked.count).toBe(3);
  });
});
