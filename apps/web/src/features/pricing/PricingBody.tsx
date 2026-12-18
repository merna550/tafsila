"use client";
/** The loaded pricing screen: header, cost lines, margin card, earlier prices and the loss warning, wired to the draft and the API. */
import type { Order, OrderQuote } from "@tafsila/schemas";
import { useState, type ReactElement } from "react";
import { CostLinesCard } from "./components/CostLinesCard";
import { LossWarningCard } from "./components/LossWarningCard";
import { MarginCard } from "./components/MarginCard";
import { PricingHeader } from "./components/PricingHeader";
import { SaveTemplateDialog } from "./components/SaveTemplateDialog";
import { SimilarPricesCard } from "./components/SimilarPricesCard";
import { TemplatePicker } from "./components/TemplatePicker";
import { useLatestLoss, usePriceTemplates, useSimilarPrices } from "./hooks/use-pricing-data";
import { usePricingActions } from "./hooks/use-pricing-actions";
import { usePricingDraft } from "./hooks/use-pricing-draft";

/** Props for {@link PricingBody}. */
export interface PricingBodyProps {
  /** The order. */
  readonly order: Order;
  /** The quote the server holds (or a prefill). */
  readonly quote: OrderQuote;
}

/**
 * Renders the screen below the loading states.
 *
 * @param props - The order and the quote.
 * @returns The screen.
 */
export function PricingBody({ order, quote }: Readonly<PricingBodyProps>): ReactElement {
  const state = usePricingDraft(quote);
  const actions = usePricingActions(order.id, state.draft, quote.overheadPercent);
  const similar = useSimilarPrices(order.id);
  const loss = useLatestLoss();
  const templates = usePriceTemplates();
  const [templateOpen, setTemplateOpen] = useState(false);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <PricingHeader
        order={order}
        disabled={actions.busy || state.price === null}
        onTemplate={() => setTemplateOpen(true)}
        onSetPrice={() => void actions.setPrice()}
      />
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-3">
          <CostLinesCard
            lines={state.draft.lines}
            price={state.price}
            overheadPercent={quote.overheadPercent}
            designId={order.designId}
            onLine={state.setLine}
            onAdd={state.addLine}
            onRemove={state.removeLine}
            picker={
              <TemplatePicker
                templates={templates}
                onPick={(template) => state.applyTemplate(template.lines, template.marginPercent)}
              />
            }
          />
        </div>
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2 lg:row-start-1 lg:col-start-4">
          <MarginCard
            margin={state.draft.margin}
            price={state.price}
            rounded={state.draft.rounded}
            onMargin={state.setMargin}
            onRounded={state.setRounded}
          />
          <SimilarPricesCard items={similar} />
          {loss === null ? null : <LossWarningCard loss={loss} />}
        </div>
      </div>
      <SaveTemplateDialog
        open={templateOpen}
        onOpenChange={setTemplateOpen}
        garmentType={order.garmentType ?? ""}
        pending={actions.busy}
        onSave={actions.saveTemplate}
      />
    </div>
  );
}
