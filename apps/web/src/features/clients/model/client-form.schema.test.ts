import { describe, expect, it } from "vitest";
import {
  clientFormSchema,
  EMPTY_CLIENT_FORM,
  parseTags,
  toCreateBody,
  toUpdateBody,
} from "./client-form.schema";

/**
 * The first error message of a failed parse.
 *
 * @param values - Form values to check.
 * @returns The message key, or undefined when valid.
 */
function firstError(values: {
  name: string;
  notes: string;
  phone?: string;
  area?: string;
  tags?: string;
}): string | undefined {
  const result = clientFormSchema.safeParse({ phone: "", area: "", tags: "", ...values });
  return result.success ? undefined : result.error.issues[0]?.message;
}

describe("clientFormSchema", () => {
  it("requires a name, also when it is only spaces", () => {
    expect(firstError({ name: "", notes: "" })).toBe("nameRequired");
    expect(firstError({ name: "   ", notes: "" })).toBe("nameRequired");
  });

  it("limits the name to 120 characters and the notes to 2000", () => {
    expect(firstError({ name: "a".repeat(120), notes: "" })).toBeUndefined();
    expect(firstError({ name: "a".repeat(121), notes: "" })).toBe("nameTooLong");
    expect(firstError({ name: "منى", notes: "a".repeat(2000) })).toBeUndefined();
    expect(firstError({ name: "منى", notes: "a".repeat(2001) })).toBe("notesTooLong");
  });

  it("trims both fields", () => {
    expect(clientFormSchema.parse({ ...EMPTY_CLIENT_FORM, name: "  منى ", notes: " x " })).toEqual({
      ...EMPTY_CLIENT_FORM,
      name: "منى",
      notes: "x",
    });
  });
});

describe("request bodies", () => {
  const empty = EMPTY_CLIENT_FORM;
  it("leaves empty fields out on create and clears them on update", () => {
    expect(toCreateBody({ ...empty, name: "منى" })).toEqual({ name: "منى" });
    expect(toCreateBody({ ...empty, name: "منى", notes: "n" })).toEqual({ name: "منى", notes: "n" });
    expect(toUpdateBody({ ...empty, name: "منى" })).toEqual({
      name: "منى",
      notes: null,
      phone: null,
      area: null,
      tags: [],
    });
  });

  it("sends phone, area and tags when filled", () => {
    const values = { ...empty, name: "منى", phone: "0101 234 5678", area: "الدقي", tags: "VIP، عروس, " };
    expect(toCreateBody(values)).toEqual({
      name: "منى",
      phone: "0101 234 5678",
      area: "الدقي",
      tags: ["VIP", "عروس"],
    });
  });
});

describe("tags", () => {
  it("splits on Latin and Arabic commas", () => {
    expect(parseTags("a, b،c ,, ")).toEqual(["a", "b", "c"]);
  });

  it("allows 5 tags of 30 characters and refuses more", () => {
    expect(firstError({ name: "منى", notes: "", tags: "a,b,c,d,e" })).toBeUndefined();
    expect(firstError({ name: "منى", notes: "", tags: "a,b,c,d,e,f" })).toBe("tagsInvalid");
    expect(firstError({ name: "منى", notes: "", tags: "x".repeat(31) })).toBe("tagsInvalid");
  });
});
