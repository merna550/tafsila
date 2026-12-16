import { describe, expect, it } from "vitest";
import { AppError } from "./errors";
import { nextPhotoNumber, ownOrderPhotoPaths, planOrderPhoto } from "./order-photos";

const OWNER = "aaaaaaaa-0000-4000-8000-00000000000a";
const ORDER = "00000000-0000-4000-8000-0000000000b1";
const JPEG = { contentType: "image/jpeg", sizeBytes: 100 };

describe("order photo rules", () => {
  it("numbers files one above the largest used", () => {
    expect(nextPhotoNumber([])).toBe(1);
    expect(nextPhotoNumber([`${OWNER}/${ORDER}/2.jpg`, `${OWNER}/${ORDER}/5.png`])).toBe(6);
  });

  it("keeps only paths inside the order's own folder", () => {
    const own = `${OWNER}/${ORDER}/1.jpg`;
    const paths = [own, `${OWNER}/other/1.jpg`, `bbbbbbbb/${ORDER}/1.jpg`, `${OWNER}/${ORDER}/x/1.jpg`];
    expect(ownOrderPhotoPaths(OWNER, ORDER, paths)).toEqual([own]);
  });

  it("plans a path and refuses a bad type, a big file and a seventh photo", () => {
    expect(planOrderPhoto(OWNER, ORDER, [], { ...JPEG, contentType: "IMAGE/WEBP" })).toBe(
      `${OWNER}/${ORDER}/1.webp`,
    );
    expect(() => planOrderPhoto(OWNER, ORDER, [], { ...JPEG, contentType: "image/gif" })).toThrow(AppError);
    expect(() => planOrderPhoto(OWNER, ORDER, [], { ...JPEG, sizeBytes: 11_000_000 })).toThrow(AppError);
    const six = Array.from({ length: 6 }, (_, i) => `${OWNER}/${ORDER}/${i + 1}.jpg`);
    expect(() => planOrderPhoto(OWNER, ORDER, six, JPEG)).toThrow(AppError);
  });
});
