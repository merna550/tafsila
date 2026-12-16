"use client";
/** Hook behind the WhatsApp dialog: the chosen kind, the editable text, and the two actions (open WhatsApp, copy). */
import { buildWhatsAppLink, WHATSAPP_TEXT_MAX } from "@tafsila/utils";
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useProfile } from "@/features/settings";
import { useWhatsAppMessage } from "@/shared/whatsapp";
import {
  firstKind,
  firstName,
  isKindAvailable,
  type MessageKind,
  type WhatsAppTarget,
} from "../model/target";
import { useRecordMessage } from "./use-record-message";

/** What the dialog shows and does. */
export interface SendWhatsApp {
  /** The chosen kind. */
  readonly kind: MessageKind;
  /** Chooses another kind (the text goes back to its template). */
  readonly selectKind: (kind: MessageKind) => void;
  /** The text as it is now (template or edited). */
  readonly text: string;
  /** Replaces the text with the user's edit. */
  readonly edit: (text: string) => void;
  /** True when there is a phone and the text is neither blank nor too long. */
  readonly canOpen: boolean;
  /** Opens WhatsApp with the text and records the event. */
  readonly open: () => void;
  /** Copies the text and says so. */
  readonly copy: () => Promise<void>;
}

/**
 * Renders the ready text of a kind for a target.
 *
 * @param target - Who and what the message is about.
 * @param kind - The message kind.
 * @returns The text, or an empty string when the kind lacks a value (the chips disable such a kind).
 */
function useTemplate(target: WhatsAppTarget, kind: MessageKind): string {
  const t = useTranslations("whatsapp.dialog");
  const render = useWhatsAppMessage();
  const profile = useProfile();
  if (!isKindAvailable(kind, target.values)) return "";
  const { stage = "", remaining = "", date = "", time = "" } = target.values;
  return render(kind, {
    client: firstName(target.clientName),
    piece: target.piece,
    workshop: profile.data?.name?.trim() || t("workshopFallback"),
    stage,
    remaining,
    date,
    time,
  }).text;
}

/**
 * Prepares the dialog state for one target.
 *
 * @param target - Who and what the message is about.
 * @param onDone - Called after WhatsApp was opened, so the dialog can close.
 * @returns The state and actions.
 */
export function useSendWhatsApp(target: WhatsAppTarget, onDone: () => void): SendWhatsApp {
  const t = useTranslations("whatsapp.dialog");
  const record = useRecordMessage();
  const { showToast } = useToast();
  const [kind, setKind] = useState<MessageKind>(() => firstKind(target.values));
  const [edited, setEdited] = useState<string | null>(null);
  const templated = useTemplate(target, kind);
  const text = edited ?? templated;
  const canOpen = target.phone !== null && text.trim() !== "" && text.length <= WHATSAPP_TEXT_MAX;
  return {
    kind,
    selectKind: (next) => {
      setKind(next);
      setEdited(null);
    },
    text,
    edit: setEdited,
    canOpen,
    open: () => {
      if (!canOpen) return;
      // Open first, inside the click: a popup blocker only allows it synchronously.
      window.open(buildWhatsAppLink(target.phone, text), "_blank", "noopener,noreferrer");
      if (target.orderId !== null) record(target.orderId, kind);
      onDone();
    },
    copy: async () => {
      try {
        await navigator.clipboard.writeText(text);
        showToast({ title: t("copied"), tone: "success" });
      } catch {
        showToast({ title: t("copyFailed"), tone: "danger" });
      }
    },
  };
}
