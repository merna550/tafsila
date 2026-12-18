"use client";
/** Hook that opens WhatsApp with the ready reply or decline message for a request. The link is built from the stored phone only, and the text goes through the shared template renderer. */
import type { IncomingRequest } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import { useProfile } from "@/features/settings";
import { firstName } from "@/features/whatsapp-send";
import { useWhatsAppMessage } from "@/shared/whatsapp";

/** The two messages a request can get. */
export interface RequestWhatsApp {
  /** Opens WhatsApp with the "we got your request, tell us more" message. */
  readonly ask: (request: IncomingRequest) => void;
  /** Opens WhatsApp with the polite decline message. */
  readonly decline: (request: IncomingRequest) => void;
}

/**
 * Prepares the two message openers.
 *
 * @returns `ask` and `decline`.
 */
export function useRequestWhatsApp(): RequestWhatsApp {
  const t = useTranslations("whatsapp.dialog");
  const render = useWhatsAppMessage();
  const profile = useProfile();
  const workshop = profile.data?.name?.trim() || t("workshopFallback");
  /**
   * Opens the link in a new tab (inside the click, so a popup blocker allows it).
   *
   * @param link - The wa.me link.
   */
  const open = (link: string): void => {
    window.open(link, "_blank", "noopener,noreferrer");
  };
  return {
    ask: (request) =>
      open(
        render("requestReply", { client: firstName(request.name), piece: request.piece, workshop }).link(
          request.phone,
        ),
      ),
    decline: (request) =>
      open(
        render("requestDecline", { client: firstName(request.name), piece: request.piece, workshop }).link(
          request.phone,
        ),
      ),
  };
}
