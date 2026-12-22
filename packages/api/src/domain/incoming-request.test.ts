import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { orderPhotoTargets, requestOrderNotes } from "./incoming-request";

const OWNER = "aaaaaaaa-0000-4000-8000-00000000000a";
const REQUEST = "00000000-0000-4000-8000-0000000000e1";
const ORDER = "00000000-0000-4000-8000-0000000000e2";

describe("orderPhotoTargets", () => {
  it("returns nothing for no photos", () => {
    expect(orderPhotoTargets(OWNER, ORDER, [])).toEqual([]);
  });

  it("numbers the targets from 1 and keeps each extension", () => {
    const from = [`${OWNER}/${REQUEST}/1.jpg`, `${OWNER}/${REQUEST}/2.png`, `${OWNER}/${REQUEST}/3.webp`];
    expect(orderPhotoTargets(OWNER, ORDER, from).map((t) => t.to)).toEqual([
      `${OWNER}/${ORDER}/1.jpg`,
      `${OWNER}/${ORDER}/2.png`,
      `${OWNER}/${ORDER}/3.webp`,
    ]);
  });

  it("skips a path whose extension is not an image", () => {
    expect(
      orderPhotoTargets(OWNER, ORDER, [`${OWNER}/${REQUEST}/1.html`, `${OWNER}/${REQUEST}/2.svg`]),
    ).toEqual([]);
  });

  it("always lands inside the order folder with unique names (property)", () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.string(), fc.constantFrom("jpg", "png", "webp", "exe", "svg")), {
          maxLength: 3,
        }),
        (files) => {
          const from = files.map(([name, ext]) => `${OWNER}/${REQUEST}/${name}.${ext}`);
          const targets = orderPhotoTargets(OWNER, ORDER, from).map((t) => t.to);
          expect(new Set(targets).size).toBe(targets.length);
          for (const to of targets) {
            expect(to.startsWith(`${OWNER}/${ORDER}/`)).toBe(true);
            expect(to.slice(`${OWNER}/${ORDER}/`.length)).toMatch(/^\d+\.(jpg|png|webp)$/);
          }
        },
      ),
    );
  });
});

describe("requestOrderNotes", () => {
  it("is null without a note or sizes", () => {
    expect(requestOrderNotes(null, null)).toBeNull();
  });

  it("joins the note and the sizes in centimetres", () => {
    expect(requestOrderNotes("Long sleeves", { bust: 905, waist: 700 })).toBe(
      "Long sleeves\n\nSizes sent (cm): bust 90.5, waist 70",
    );
  });

  it("keeps the sizes when there is no note and never passes 2000 characters", () => {
    expect(requestOrderNotes(null, { hip: 1000 })).toBe("Sizes sent (cm): hip 100");
    expect(requestOrderNotes("x".repeat(3000), null)?.length).toBe(2000);
  });
});
