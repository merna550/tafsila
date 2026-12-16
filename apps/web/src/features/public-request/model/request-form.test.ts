import { describe, expect, it } from "vitest";
import { addPhotos, buildRequest, EMPTY_REQUEST, type RequestValues } from "./request-form";

const FILLED: RequestValues = { ...EMPTY_REQUEST, name: " منى ", phone: "010 1234 5678", piece: "عباية" };

describe("buildRequest", () => {
  it("builds a body from the required fields only", () => {
    expect(buildRequest(FILLED)).toEqual({
      ok: true,
      body: { name: "منى", phone: "010 1234 5678", piece: "عباية" },
    });
  });

  it("converts centimetres to millimetres and keeps only the given measurements", () => {
    const built = buildRequest({
      ...FILLED,
      bust: "90",
      waist: "70.5",
      note: "ملاحظة",
      neededBy: "2027-01-15",
    });
    expect(built).toMatchObject({
      ok: true,
      body: { measurements: { bust: 900, waist: 705 }, note: "ملاحظة", neededBy: "2027-01-15" },
    });
  });

  it("reports one problem per wrong field", () => {
    const built = buildRequest({
      ...EMPTY_REQUEST,
      phone: "123",
      bust: "3",
      hip: "abc",
      note: "x".repeat(501),
      neededBy: "soon",
    });
    expect(built).toEqual({
      ok: false,
      errors: {
        name: "required",
        piece: "required",
        phone: "invalid",
        note: "tooLong",
        neededBy: "invalid",
        bust: "invalid",
        hip: "invalid",
      },
    });
  });

  it("passes the honeypot text on so the server can drop the request", () => {
    expect(buildRequest({ ...FILLED, website: "x" })).toMatchObject({ body: { website: "x" } });
  });
});

describe("addPhotos", () => {
  it("never keeps more than three files", () => {
    const file = (n: number) => new File(["x"], `${n}.jpg`, { type: "image/jpeg" });
    expect(addPhotos([file(1), file(2)], [file(3), file(4)]).map((f) => f.name)).toEqual([
      "1.jpg",
      "2.jpg",
      "3.jpg",
    ]);
  });
});
