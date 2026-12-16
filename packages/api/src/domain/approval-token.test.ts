import { isValidApprovalToken } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { hashApprovalToken, newApprovalToken } from "./approval-token";

describe("approval token", () => {
  it("is 22 base64url characters and different every time", () => {
    const tokens = new Set(Array.from({ length: 50 }, () => newApprovalToken()));
    expect(tokens.size).toBe(50);
    for (const token of tokens) expect(isValidApprovalToken(token)).toBe(true);
  });

  it("hashes to the known SHA-256 hex of the text", async () => {
    expect(await hashApprovalToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("rejects text that is not a token", () => {
    for (const bad of ["", "short", "a".repeat(23), "a".repeat(21) + "/", "a".repeat(21) + " "]) {
      expect(isValidApprovalToken(bad)).toBe(false);
    }
  });
});
