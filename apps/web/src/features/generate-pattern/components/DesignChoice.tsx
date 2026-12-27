"use client";
/** "Which pattern?": a title search, single-choice cards of my designs and "load more" (issue #506). */
import { Button, EmptyState, Input, OptionCardGroup, Skeleton, type OptionCardOption } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { NewPatternLink, useDesigns } from "@/entities/design";
import { OptionIllustration } from "@/features/design-picker";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";

/** Props for {@link DesignChoice}. */
interface DesignChoiceProps {
  /** The client the pattern is for (the "new pattern" link keeps her). */
  readonly clientId: string;
  /** The chosen design, or null. */
  readonly value: string | null;
  /** Called with a design id. */
  readonly onChange: (id: string) => void;
}

/**
 * Renders the search box, the cards and the way to a new pattern.
 *
 * @param props - Client, chosen design and the change handler.
 * @returns The choice pane.
 */
export function DesignChoice({ clientId, value, onChange }: Readonly<DesignChoiceProps>): ReactElement {
  const t = useTranslations("generatePattern.design");
  const locale = useLocale() as AppLocale;
  const [text, setText] = useState("");
  const q = useDebouncedValue(text.trim());
  const list = useDesigns({ q });
  const options: OptionCardOption[] = list.designs.map((design) => ({
    value: design.id,
    label: design.title,
    illustration: <OptionIllustration path="category" value={design.category} />,
    ...(design.currentVersionId === null ? { disabledReason: t("noVersion") } : {}),
  }));
  if (list.isPending) return <Skeleton className="h-48 w-full" />;
  if (list.designs.length === 0 && q === "") {
    return (
      <EmptyState
        title={t("empty.title")}
        description={t("empty.description")}
        action={<NewPatternLink clientId={clientId} />}
      />
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="text-base font-semibold text-text">{t("title")}</h3>
      <Input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("search")}
        aria-label={t("search")}
      />
      {options.length === 0 ? (
        <p className="text-base text-muted">{t("noMatch")}</p>
      ) : (
        <OptionCardGroup
          label={t("title")}
          dir={DIRECTION[locale]}
          options={options}
          value={value ?? undefined}
          onValueChange={onChange}
          className="lg:grid-cols-3!"
        />
      )}
      {list.hasMore ? (
        <Button variant="secondary" onClick={list.loadMore} disabled={list.isLoadingMore}>
          {t("more")}
        </Button>
      ) : null}
      <NewPatternLink clientId={clientId} variant="secondary" label={t("new")} className="self-start" />
    </div>
  );
}
