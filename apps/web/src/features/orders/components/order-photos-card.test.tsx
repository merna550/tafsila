import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { OrderPhotosCard } from "./OrderPhotosCard";

let photos: { index: number; path: string; url: string }[] = [];
vi.mock("../hooks/use-order-photos", () => ({
  useOrderPhotos: () => ({ isPending: false, isSuccess: true, data: { photos } }),
}));
vi.mock("../hooks/use-order-photo-actions", () => ({
  useOrderPhotoActions: () => ({
    add: vi.fn(),
    remove: vi.fn(),
    problem: undefined,
    adding: false,
    removing: false,
  }),
}));

/**
 * Builds the photos the mocked list returns.
 *
 * @param count - How many.
 * @returns Photos with positions 0 to count - 1.
 */
function listOf(count: number): typeof photos {
  return Array.from({ length: count }, (_, index) => ({
    index,
    path: `u/o/${index + 1}.jpg`,
    url: `https://read.test/${index}`,
  }));
}

describe("OrderPhotosCard", () => {
  it("shows the empty hint and an enabled add button with no photos", () => {
    photos = [];
    const html = renderWithIntl(<OrderPhotosCard orderId="o1" />, "en");
    expect(html).toContain("No photos yet");
    expect(html).toContain("0 of 6 photos");
    expect(html).not.toContain('disabled=""');
  });

  it("shows each photo with a remove button named by its position", () => {
    photos = listOf(2);
    const html = renderWithIntl(<OrderPhotosCard orderId="o1" />, "en");
    expect(html).toContain('src="https://read.test/1"');
    expect(html).toContain('aria-label="Remove photo 2"');
    expect(html).toContain("2 of 6 photos");
  });

  it("disables adding at six photos and says so, in Arabic too", () => {
    photos = listOf(6);
    const html = renderWithIntl(<OrderPhotosCard orderId="o1" />, "ar");
    expect(html).toContain("ست صور، أقصى عدد للطلب");
    expect(html).toMatch(/disabled=""[^>]*>.*إضافة صور/s);
  });
});
