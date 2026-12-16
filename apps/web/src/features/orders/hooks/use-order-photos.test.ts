import { beforeEach, describe, expect, it, vi } from "vitest";
import { addOrderPhoto } from "./use-order-photos";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn(), uploadToSignedUrl: vi.fn(), preparePhoto: vi.fn() }));
vi.mock("@/shared/api", () => mocks);
vi.mock("@/shared/image-prepare", () => ({ preparePhoto: mocks.preparePhoto }));
const { apiRequest, uploadToSignedUrl, preparePhoto } = mocks;

const FILE = new File(["x"], "big.png", { type: "image/png" });
const PREPARED = new Blob(["scaled"], { type: "image/jpeg" });

beforeEach(() => {
  vi.resetAllMocks();
  preparePhoto.mockResolvedValue(PREPARED);
});

describe("addOrderPhoto", () => {
  it("scales the file, asks for a signed upload with the scaled size and uploads the scaled blob", async () => {
    apiRequest.mockResolvedValue({ index: 0, path: "p", signedUrl: "https://upload.test/x", token: "t" });
    uploadToSignedUrl.mockResolvedValue(undefined);
    await addOrderPhoto("o1", FILE);
    expect(preparePhoto).toHaveBeenCalledWith(FILE);
    expect(apiRequest).toHaveBeenCalledWith(
      "/orders/o1/photos",
      expect.objectContaining({
        method: "POST",
        body: { contentType: "image/jpeg", sizeBytes: PREPARED.size },
      }),
    );
    expect(uploadToSignedUrl).toHaveBeenCalledWith("https://upload.test/x", PREPARED);
  });

  it("removes the recorded place again when the upload fails, and rethrows", async () => {
    apiRequest.mockResolvedValueOnce({ index: 2, path: "p", signedUrl: "https://upload.test/x", token: "t" });
    apiRequest.mockResolvedValueOnce(undefined);
    uploadToSignedUrl.mockRejectedValue(new Error("network"));
    await expect(addOrderPhoto("o1", FILE)).rejects.toThrow("network");
    expect(apiRequest).toHaveBeenLastCalledWith(
      "/orders/o1/photos/2",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("does not call the API when the file cannot be prepared", async () => {
    preparePhoto.mockRejectedValue(new Error("unreadable"));
    await expect(addOrderPhoto("o1", FILE)).rejects.toThrow("unreadable");
    expect(apiRequest).not.toHaveBeenCalled();
  });
});
