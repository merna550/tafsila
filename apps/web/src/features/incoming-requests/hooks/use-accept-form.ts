"use client";
/** State of the accept dialog: the typed values, the problems after a try, and the submit that creates the order and opens it. */
import type { IncomingRequest } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useApiErrorHandler } from "@/shared/error-display";
import { useRouter } from "@/shared/i18n";
import {
  checkAccept,
  EMPTY_ACCEPT,
  type AcceptField,
  type AcceptProblem,
  type AcceptValues,
} from "../model/accept-form";
import { useAcceptRequest } from "./use-request-actions";

/** What the dialog shows and does. */
export interface AcceptForm {
  /** The fields as typed. */
  readonly values: AcceptValues;
  /** Problems found at the last try, per field. */
  readonly problems: Partial<Record<AcceptField, AcceptProblem>>;
  /** True while the accept is on its way (the submit is disabled). */
  readonly pending: boolean;
  /** Changes some fields and clears the problems. */
  readonly edit: (changes: Partial<AcceptValues>) => void;
  /** Checks the form and accepts the request. */
  readonly submit: () => Promise<void>;
}

/**
 * Builds the accept form of one request.
 *
 * @param request - The request being accepted.
 * @param onDone - Called after the order was created, so the dialog can close.
 * @returns The state and the submit.
 */
export function useAcceptForm(request: IncomingRequest, onDone: () => void): AcceptForm {
  const t = useTranslations("requests.accept");
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const router = useRouter();
  const accept = useAcceptRequest();
  const [values, setValues] = useState<AcceptValues>(EMPTY_ACCEPT);
  const [problems, setProblems] = useState<Partial<Record<AcceptField, AcceptProblem>>>({});
  return {
    values,
    problems,
    pending: accept.isPending,
    edit: (changes) => {
      setValues((current) => ({ ...current, ...changes }));
      setProblems({});
    },
    submit: async () => {
      const checked = checkAccept(values);
      if ("problems" in checked) {
        setProblems(checked.problems);
        return;
      }
      try {
        const done = await accept.mutateAsync({ id: request.id, input: checked.input });
        showToast({
          title: done.photosCopied ? t("done") : t("photosNotCopied"),
          tone: done.photosCopied ? "success" : "warning",
        });
        onDone();
        router.push(`/orders/${done.orderId}`);
      } catch (error) {
        handleError(error, "action");
      }
    },
  };
}
