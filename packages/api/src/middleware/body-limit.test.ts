import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { AppError } from "../domain/errors";
import { bodyLimit } from "./body-limit";

const app = new Hono()
  .post("/", bodyLimit(10, "PATTERN_DOCUMENT_TOO_LARGE"), async (c) => c.text(await c.req.text()))
  .onError((error, c) => c.text(error instanceof AppError ? error.code : "other", 413));

/**
 * A request whose body arrives without a length.
 *
 * @param text - The body.
 * @returns The request options.
 */
const streamed = (text: string): RequestInit & { duplex: "half" } => ({
  method: "POST",
  duplex: "half",
  body: new Blob([text]).stream(),
});

describe("bodyLimit", () => {
  it("passes a body at the limit on and refuses one byte more, with and without a length", async () => {
    const sized = (body: string) => ({
      method: "POST",
      body,
      headers: { "content-length": String(body.length) },
    });
    for (const request of [sized, streamed]) {
      expect(await (await app.request("/", request("0123456789"))).text()).toBe("0123456789");
      const refused = await app.request("/", request("0123456789x"));
      expect([refused.status, await refused.text()]).toEqual([413, "PATTERN_DOCUMENT_TOO_LARGE"]);
    }
  });
});
