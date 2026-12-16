"use client";
/** Hook behind the public request form: the typed values, the picked photos, the checks and the send. */
import { useTranslations, useLocale } from "next-intl";
import { useState } from "react";
import { ApiError, CLIENT_ERROR_MESSAGES, type Locale } from "@/shared/api";
import { ImagePrepareError, type ImagePrepareCode } from "@/shared/image-prepare";
import {
  addPhotos,
  buildRequest,
  EMPTY_REQUEST,
  type RequestField,
  type RequestProblem,
  type RequestValues,
} from "../model/request-form";
import { sendRequest } from "./send-request";

/** Message key (under `uploadDesign.errors`) per photo preparation failure. */
const PREPARE_ERROR_KEYS: Record<ImagePrepareCode, "heic" | "tooLarge" | "unreadable"> = {
  heic_unsupported: "heic",
  output_too_large: "tooLarge",
  unreadable: "unreadable",
};

/** What the form screen reads. */
export interface RequestForm {
  readonly values: RequestValues;
  readonly photos: readonly File[];
  readonly errors: Partial<Record<RequestField, RequestProblem>>;
  /** A refusal or failure to show above the button, or null. */
  readonly problem: string | null;
  readonly pending: boolean;
  /** Set once the request arrived: how many photos did not upload. */
  readonly sent: { readonly photosFailed: number } | null;
  readonly edit: (patch: Partial<RequestValues>) => void;
  readonly pickPhotos: (files: readonly File[]) => void;
  readonly removePhoto: (index: number) => void;
  readonly submit: () => Promise<void>;
}

/**
 * Holds the state of the public request form.
 *
 * @param slug - The workshop's link name.
 * @returns The state and the actions.
 */
export function useRequestForm(slug: string): RequestForm {
  const t = useTranslations("uploadDesign.errors");
  const locale = useLocale() as Locale;
  const [values, setValues] = useState<RequestValues>(EMPTY_REQUEST);
  const [photos, setPhotos] = useState<File[]>([]);
  const [errors, setErrors] = useState<Partial<Record<RequestField, RequestProblem>>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState<RequestForm["sent"]>(null);
  /**
   * Turns a failure into the message shown above the button; a refused phone is also marked on its field.
   *
   * @param error - What failed.
   */
  const explain = (error: unknown): void => {
    if (error instanceof ImagePrepareError) setProblem(t(PREPARE_ERROR_KEYS[error.code]));
    else if (error instanceof ApiError) {
      if (error.code === "CLIENT_PHONE_INVALID") setErrors({ phone: "invalid" });
      setProblem(error.localizedMessage(locale));
    } else setProblem(CLIENT_ERROR_MESSAGES.unknown[locale]);
  };
  /**
   * Checks the form and sends it; a wrong field stops the send, a refusal is shown above the button.
   */
  const submit = async (): Promise<void> => {
    const built = buildRequest(values);
    setErrors(built.ok ? {} : built.errors);
    setProblem(null);
    if (!built.ok || pending) return;
    setPending(true);
    try {
      setSent(await sendRequest(built.body, photos, slug));
    } catch (error) {
      explain(error);
    } finally {
      setPending(false);
    }
  };
  return {
    values,
    photos,
    errors,
    problem,
    pending,
    sent,
    edit: (patch) => setValues((previous) => ({ ...previous, ...patch })),
    pickPhotos: (files) => setPhotos((previous) => addPhotos(previous, files)),
    removePhoto: (index) => setPhotos((previous) => previous.filter((_, i) => i !== index)),
    submit,
  };
}
