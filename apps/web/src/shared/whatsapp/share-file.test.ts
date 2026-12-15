/** Browser APIs are stubbed: the web tests run without a DOM. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { shareFile } from "./share-file";

const FILE = new File(["x"], "report.pdf", { type: "application/pdf" });
const INPUT = { file: FILE, text: "Hi", phone: "+201012345678" };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("shareFile", () => {
  it("uses the share sheet when files can be shared", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { canShare: () => true, share });
    expect(await shareFile(INPUT)).toBe("shared");
    expect(share).toHaveBeenCalledWith({ files: [FILE], text: "Hi" });
  });

  it("reports a closed share sheet as cancelled", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("closed", "AbortError"));
    vi.stubGlobal("navigator", { canShare: () => true, share });
    expect(await shareFile(INPUT)).toBe("cancelled");
  });

  it("downloads the file and opens the link when sharing is not possible", async () => {
    vi.stubGlobal("navigator", {});
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: () => "blob:1", revokeObjectURL: revoke });
    const click = vi.fn();
    const anchor = { click } as unknown as HTMLAnchorElement;
    vi.stubGlobal("document", { createElement: () => anchor });
    const open = vi.fn();
    vi.stubGlobal("window", { open });
    expect(await shareFile(INPUT)).toBe("downloaded");
    expect(click).toHaveBeenCalledOnce();
    expect(anchor.download).toBe("report.pdf");
    expect(revoke).toHaveBeenCalledWith("blob:1");
    expect(open).toHaveBeenCalledWith("https://wa.me/201012345678?text=Hi", "_blank", "noopener");
  });
});
