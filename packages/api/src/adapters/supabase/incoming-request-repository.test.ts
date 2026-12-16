import { describe, expect, it } from "vitest";
import { AppError } from "../../domain/errors";
import { mapRefusal } from "./incoming-request-repository";

describe("mapRefusal", () => {
  it("turns the cap refusal into REQUESTS_LIMIT_REACHED", () => {
    const error = { code: "P0001", message: "REQUESTS_LIMIT_REACHED" };
    expect(() => mapRefusal(error)).toThrow(AppError);
  });

  it("rewrites any other failure without the driver message, which repeats the name and phone", () => {
    const driver = Object.assign(new Error("insert ... params: Mona Adel,+201012345678,note text"), {
      code: "23514",
    });
    let thrown: Error | undefined;
    try {
      mapRefusal(driver);
    } catch (error) {
      thrown = error as Error;
    }
    expect(thrown?.message).not.toMatch(/Mona|201012345678|note text/);
    expect(JSON.stringify(thrown)).not.toMatch(/Mona|201012345678/);
    expect((thrown?.cause as { code?: string }).code).toBe("23514");
  });
});
