"use client";
/** The /designs/new screen: choose the garment type; the design is created on the choice and the editor opens. */
import type { GarmentCategory } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { Link, useRouter } from "@/shared/i18n";
import { useApiErrorHandler } from "@/shared/error-display";
import { DesignsBreadcrumb } from "./components/DesignsBreadcrumb";
import { CategoryStep } from "./components/CategoryStep";
import { StartCards } from "./components/StartCards";
import { ClientChipSlot } from "./ClientChipSlot";
import { useCreateDesign } from "./hooks/use-create-design";
import { editorHref } from "./model/editor-query";

/** Props for {@link CategoryStepScreen}. */
interface CategoryStepScreenProps {
  /** The client the design is for, from `?clientId=`. */
  readonly clientId?: string;
}

/**
 * Shows the category step and creates the design on the choice.
 *
 * @param props - The optional client.
 * @returns The screen.
 */
export function CategoryStepScreen({ clientId }: Readonly<CategoryStepScreenProps>): ReactElement {
  const t = useTranslations("designPicker");
  const router = useRouter();
  const handleError = useApiErrorHandler();
  const create = useCreateDesign();
  /**
   * Creates the design and opens its editor; a failure shows the shared error toast and keeps the cards.
   *
   * @param category - The chosen garment type.
   */
  const choose = async (category: GarmentCategory): Promise<void> => {
    try {
      const design = await create.mutateAsync(category);
      router.replace(editorHref(design.id, clientId === undefined ? {} : { clientId }));
    } catch (error) {
      handleError(error, "action");
    }
  };
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <DesignsBreadcrumb current={t("newDesign")} />
      <section className="flex flex-col gap-6 rounded-lg border border-transparent shadow-card bg-surface p-5 md:p-8">
        <header className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-2xl font-bold text-text">{t("start.title")}</h1>
            <p className="text-base text-muted">{t("start.subtitle")}</p>
          </div>
          <Link
            href="/designs"
            aria-label={t("start.close")}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-xl text-muted hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus"
          >
            <span aria-hidden="true">×</span>
          </Link>
        </header>
        {clientId === undefined ? null : (
          <ClientChipSlot clientId={clientId} onRemove={() => router.replace("/designs/new")} />
        )}
        <StartCards />
        <section id="garment-type" aria-labelledby="garment-type-heading" className="flex flex-col gap-3">
          <h2 id="garment-type-heading" className="text-lg font-semibold text-text">
            {t("start.groupTitle")}
          </h2>
          <CategoryStep onChoose={(category) => void choose(category)} pending={create.isPending} />
        </section>
      </section>
    </div>
  );
}
