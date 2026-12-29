"use client";
/** The top row: the menus, the title with its badges, the look, undo and redo, and the export button (issue #550). */
import { Badge, Button, IconButton, MenuButton, SegmentedControl } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { EditorMenu, EditorTheme, HistoryControls } from "../model/types";
import type { SaveStatus } from "../model/save-status";
import { SaveBadge } from "./SaveStatus";
import { EditorIcon } from "./tool-icons";

/** Props of {@link EditorMenuBar}. */
interface EditorMenuBarProps {
  /** The design title with the version number. */
  readonly title: string;
  /** Whether the drawing was changed by hand. */
  readonly isEdited: boolean;
  /** The menus. */
  readonly menus: readonly EditorMenu[];
  /** Undo and redo. */
  readonly history: HistoryControls;
  /** Goes back to the version. */
  readonly onLeave: () => void;
  /** How saving goes. */
  readonly saveStatus: SaveStatus;
  /** How many versions are kept, once known. */
  readonly versionCount: number | undefined;
  /** Opens the versions. */
  readonly onVersions: () => void;
  /** Opens the export dialog. */
  readonly onExport: () => void;
  /** The look in use. */
  readonly theme: EditorTheme;
  /** Changes the look. */
  readonly onTheme: (theme: EditorTheme) => void;
}

/**
 * Undo and redo. They stay focusable when there is nothing to do, so the keyboard is not thrown off the button.
 *
 * @param props - What can be undone and redone.
 * @returns The two buttons.
 */
function HistoryButtons({ canUndo, canRedo, undo, redo }: Readonly<HistoryControls>): ReactElement {
  const t = useTranslations("patternEditor");
  return (
    <>
      <IconButton
        label={t("undo")}
        aria-disabled={!canUndo}
        className={canUndo ? "text-text!" : "text-muted! opacity-50"}
        onClick={undo}
        data-testid="editor-undo"
      >
        <EditorIcon>
          <path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3" />
        </EditorIcon>
      </IconButton>
      <IconButton
        label={t("redo")}
        aria-disabled={!canRedo}
        className={canRedo ? "text-text!" : "text-muted! opacity-50"}
        onClick={redo}
        data-testid="editor-redo"
      >
        <EditorIcon>
          <path d="m16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h3" />
        </EditorIcon>
      </IconButton>
    </>
  );
}

/**
 * The end of the row: the look, undo and redo, the versions, and the export button.
 *
 * @param props - The actions and the look.
 * @returns The buttons.
 */
function EndActions({
  history,
  versionCount,
  onVersions,
  onExport,
  theme,
  onTheme,
}: Readonly<
  Pick<EditorMenuBarProps, "history" | "versionCount" | "onVersions" | "onExport" | "theme" | "onTheme">
>): ReactElement {
  const t = useTranslations("patternEditor");
  return (
    <>
      <div className="hidden shrink-0 xl:block">
        <SegmentedControl
          label={t("theme.label")}
          value={theme}
          onChange={onTheme}
          options={[
            { value: "dark", label: t("theme.dark") },
            { value: "light", label: t("theme.light") },
          ]}
        />
      </div>
      <div className="hidden shrink-0 items-center gap-1 lg:flex">
        <HistoryButtons {...history} />
        <Button
          variant="secondary"
          onClick={onVersions}
          aria-haspopup="dialog"
          className="px-4! text-sm! whitespace-nowrap"
          data-testid="editor-versions"
        >
          {versionCount === undefined
            ? t("versions.button")
            : t("versions.buttonCount", { count: versionCount })}
        </Button>
      </div>
      <Button
        onClick={onExport}
        aria-haspopup="dialog"
        className="shrink-0 px-4! text-sm!"
        data-testid="editor-export"
      >
        {t("export")}
      </Button>
    </>
  );
}

/**
 * Renders the row. On a narrow screen only the way back, the title and the export button stay.
 *
 * @param props - The title, the actions and the look.
 * @returns The header.
 */
export function EditorMenuBar({
  title,
  isEdited,
  saveStatus,
  menus,
  onLeave,
  ...end
}: Readonly<EditorMenuBarProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  return (
    <header className="flex shrink-0 items-center gap-1 border-b border-line bg-surface px-3 py-1">
      <IconButton
        label={t("back")}
        onClick={onLeave}
        className="shrink-0 text-text!"
        data-testid="editor-leave"
      >
        <EditorIcon>
          <path d={dir === "rtl" ? "M5 12h14m-6-6 6 6-6 6" : "M19 12H5m6-6-6 6 6 6"} />
        </EditorIcon>
      </IconButton>
      <div role="group" aria-label={t("menu.label")} className="hidden shrink-0 items-center lg:flex">
        {menus.map((menu) => (
          <MenuButton key={menu.key} label={t(`menu.${menu.key}`)} items={menu.items} dir={dir} />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-center gap-2 px-2">
        <h1 className="min-w-0 truncate text-sm font-semibold text-text" data-testid="editor-title">
          {title}
        </h1>
        {isEdited ? (
          <Badge tone="warning" className="shrink-0 whitespace-nowrap" data-testid="editor-edited">
            {t("editedByHand")}
          </Badge>
        ) : null}
        <SaveBadge status={saveStatus} />
      </div>
      <EndActions {...end} />
    </header>
  );
}
