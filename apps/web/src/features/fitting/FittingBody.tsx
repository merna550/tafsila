"use client";
/** The loaded fitting screen: header, correction rows, hint, affected pieces, marks and photos, wired to their data. */
import type { FitCorrectionsResponse, Order } from "@tafsila/schemas";
import { Checkbox, useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useApiErrorHandler } from "@/shared/error-display";
import { AffectedPieces } from "./components/AffectedPieces";
import { FitHeader } from "./components/FitHeader";
import { FitMarks } from "./components/FitMarks";
import { FitPhotos } from "./components/FitPhotos";
import { FitRows } from "./components/FitRows";
import { HintCard } from "./components/HintCard";
import { useAcceptCorrectionHint, useCorrectionHints } from "./hooks/use-correction-hints";
import { useFitActions } from "./hooks/use-fit-actions";
import { useFitDraft } from "./hooks/use-fit-draft";
import { useAddFitPhoto, useFitPhotos, useRemoveFitPhoto } from "./hooks/use-fit-photos";
import { fitView } from "./model/fit-draft";

/** Props for {@link FittingBody}. */
export interface FittingBodyProps {
  /** The order. */
  readonly order: Order;
  /** The corrections, pattern and preview the server holds. */
  readonly server: FitCorrectionsResponse;
}

/**
 * The hint cards of the client, minus the ones put away.
 *
 * @param props - The order.
 * @param props.order - The order.
 * @returns The cards.
 */
function Hints({ order }: Readonly<{ order: Order }>): ReactElement {
  const hints = useCorrectionHints(order.clientId);
  const accept = useAcceptCorrectionHint(order.clientId);
  const { showToast } = useToast();
  const t = useTranslations("fitting.hint");
  const handleError = useApiErrorHandler();
  const [hidden, setHidden] = useState<readonly string[]>([]);
  return (
    <>
      {(hints.data ?? [])
        .filter((hint) => !hidden.includes(hint.measurementKey))
        .map((hint) => (
          <HintCard
            key={hint.measurementKey}
            hint={hint}
            clientName={order.clientName}
            pending={accept.isPending}
            onDismiss={() => setHidden([...hidden, hint.measurementKey])}
            onAccept={() =>
              accept.mutate(hint.measurementKey, {
                onSuccess: () => showToast({ title: t("accepted"), tone: "success" }),
                onError: (error) => handleError(error),
              })
            }
          />
        ))}
    </>
  );
}

/**
 * Both fitting photos wired to their hooks.
 *
 * @param props - The order id.
 * @param props.orderId - Order id.
 * @returns The photos card.
 */
function Photos({ orderId }: Readonly<{ orderId: string }>): ReactElement {
  const photos = useFitPhotos(orderId);
  const add = useAddFitPhoto(orderId);
  const remove = useRemoveFitPhoto(orderId);
  const handleError = useApiErrorHandler();
  const urls = Object.fromEntries((photos.data?.photos ?? []).map((p) => [p.slot, p.url]));
  return (
    <FitPhotos
      urls={urls}
      busy={add.isPending || remove.isPending}
      onAdd={(slot, file) => add.mutate({ slot, file }, { onError: (error) => handleError(error) })}
      onRemove={(slot) => remove.mutate(slot, { onError: (error) => handleError(error) })}
    />
  );
}

/**
 * The notes above the columns: no linked pattern, or why the last apply was refused.
 *
 * @param props - Whether a pattern is linked and the refusal lines.
 * @param props.noPattern - True when the order has no linked pattern.
 * @param props.problem - Lines of the last refusal.
 * @returns The notes.
 */
function Notices({
  noPattern,
  problem,
}: Readonly<{ noPattern: boolean; problem: readonly string[] }>): ReactElement {
  const t = useTranslations("fitting");
  return (
    <>
      {noPattern ? (
        <p
          id="fit-no-pattern"
          role="note"
          className="m-0 rounded-md bg-order-waiting-soft px-4 py-3 text-sm text-order-waiting-ink"
        >
          {t("actions.noPattern")}
        </p>
      ) : null}
      {problem.length > 0 ? (
        <div role="alert" className="rounded-md bg-late-soft px-4 py-3 text-sm text-late-ink">
          <strong className="block">{t("toasts.invalidTitle")}</strong>
          {problem.map((line) => (
            <p key={line} className="m-0">
              {line}
            </p>
          ))}
        </div>
      ) : null}
    </>
  );
}

/**
 * The "also update her newest measurements" tick.
 *
 * @param props - The state and its setter.
 * @param props.checked - Whether it is ticked.
 * @param props.onChange - Called with the new state.
 * @returns The labelled checkbox.
 */
function UpdateClientOption({
  checked,
  onChange,
}: Readonly<{ checked: boolean; onChange: (next: boolean) => void }>): ReactElement {
  const t = useTranslations("fitting.actions");
  return (
    <label className="flex items-center gap-3 text-sm text-text">
      <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)} />
      {t("updateClient")}
    </label>
  );
}

/**
 * Renders the whole screen below the loading states.
 *
 * @param props - The order and the server's corrections.
 * @returns The screen.
 */
export function FittingBody({ order, server }: Readonly<FittingBodyProps>): ReactElement {
  const draft = useFitDraft(order.id, server);
  const actions = useFitActions(order.id, draft, server);
  const [updateClient, setUpdateClient] = useState(true);
  const view = fitView(server, draft.rows);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <FitHeader
        order={order}
        nextVersionNo={view.nextVersionNo}
        canApply={view.canApply}
        busy={actions.applying}
        noPattern={view.noPattern}
        onApply={() => void actions.apply(updateClient)}
        onNote={() => void actions.saveNote()}
      />
      <Notices noPattern={view.noPattern} problem={actions.problem} />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <FitRows
            rows={draft.rows}
            baseMm={view.baseMm}
            onStep={draft.step}
            onNote={draft.setNote}
            onAdd={draft.add}
          />
          <Hints order={order} />
          <AffectedPieces
            preview={server.preview}
            currentVersionNo={view.currentVersionNo}
            stale={draft.unsaved}
          />
          {view.noPattern ? null : <UpdateClientOption checked={updateClient} onChange={setUpdateClient} />}
        </div>
        <div className="order-first flex min-w-0 flex-col gap-6 lg:order-last">
          <FitMarks rows={draft.rows} />
          <Photos orderId={order.id} />
        </div>
      </div>
    </div>
  );
}
