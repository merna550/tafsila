/** Shares a file with its message: the phone's share sheet, or a download plus a WhatsApp link on desktop (FR-WS-11). */
import { buildWhatsAppLink } from "@tafsila/utils";

/** What happened to the share. */
export type ShareResult = "shared" | "cancelled" | "downloaded";

/** Input of {@link shareFile}. */
export interface ShareFileInput {
  file: File;
  text: string;
  /** Stored E.164 phone for the fallback link, or null. */
  phone: string | null;
}

/**
 * Downloads a file through a temporary object URL.
 *
 * @param file - The file to save.
 */
function download(file: File): void {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Shares a file with the Web Share API when the device can, else downloads it and opens WhatsApp with the text.
 *
 * @param input - File, message text and the client's phone.
 * @returns "shared", "cancelled" (the person closed the sheet) or "downloaded".
 */
export async function shareFile({ file, text, phone }: ShareFileInput): Promise<ShareResult> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      throw error;
    }
  }
  download(file);
  window.open(buildWhatsAppLink(phone, text), "_blank", "noopener");
  return "downloaded";
}
