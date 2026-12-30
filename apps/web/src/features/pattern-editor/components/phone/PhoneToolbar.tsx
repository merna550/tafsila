"use client";
/** The five tools under the canvas on a phone (board `EditorMobile`, issue #550). */
import { Button, MoreIcon } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useEffect, type ComponentProps, type ReactElement, type ReactNode } from "react";
import type { EditorTool } from "../../model/types";
import { LayersIcon, ToolIcon } from "../tool-icons";

/** Room a notice leaves for the toolbar. */
const TOAST_INSET = "4rem";

/** Props of {@link PhoneToolbar}. */
interface PhoneToolbarProps {
  /** The tool in use. */
  readonly tool: EditorTool;
  /** Changes the tool. */
  readonly onTool: (tool: EditorTool) => void;
  /** Says that measuring is coming. */
  readonly onMeasure: () => void;
  /** Opens the pieces and layers. */
  readonly onLayers: () => void;
  /** Opens the other actions. */
  readonly onMore: () => void;
}

/**
 * One button: an icon over its name.
 *
 * @param props - Button props, the icon, the name and whether it is on.
 * @returns The button, at least 48 px high.
 */
function BarButton({
  icon,
  name,
  isOn = false,
  ...rest
}: Readonly<
  ComponentProps<typeof Button> & { icon: ReactNode; name: string; isOn?: boolean }
>): ReactElement {
  return (
    <Button
      variant={isOn ? "secondary" : "text"}
      className={`min-h-12! min-w-12 flex-1 flex-col gap-0.5! px-1! text-xs! ${isOn ? "" : "text-muted!"}`}
      {...rest}
    >
      {icon}
      {name}
    </Button>
  );
}

/**
 * Renders the toolbar. Measuring is not built yet: its button stays and says so.
 *
 * @param props - The tool in use and the actions.
 * @returns The toolbar.
 */
export function PhoneToolbar({
  tool,
  onTool,
  onMeasure,
  onLayers,
  onMore,
}: Readonly<PhoneToolbarProps>): ReactElement {
  const t = useTranslations("patternEditor");
  useEffect(() => {
    const { style } = document.body;
    style.setProperty("--toast-inset", TOAST_INSET);
    return () => {
      style.removeProperty("--toast-inset");
    };
  }, []);
  return (
    <div
      role="group"
      aria-label={t("toolbar")}
      className="flex shrink-0 items-center gap-1 border-t border-line bg-surface p-1.5"
      data-testid="phone-toolbar"
    >
      {(["select", "nodes"] as const).map((key) => (
        <BarButton
          key={key}
          icon={<ToolIcon name={key} />}
          name={t(`phone.${key}`)}
          isOn={tool === key}
          aria-pressed={tool === key}
          onClick={() => onTool(key)}
          data-testid={`tool-${key}`}
        />
      ))}
      <BarButton
        icon={<ToolIcon name="measure" />}
        name={t("tools.measure")}
        aria-label={t("soon", { name: t("tools.measure") })}
        aria-disabled="true"
        onClick={onMeasure}
        data-testid="tool-measure"
      />
      <BarButton
        icon={<LayersIcon />}
        name={t("phone.layers")}
        aria-haspopup="dialog"
        onClick={onLayers}
        data-testid="tool-layers"
      />
      <BarButton
        icon={<MoreIcon className="size-5" />}
        name={t("phone.more")}
        aria-haspopup="dialog"
        onClick={onMore}
        data-testid="tool-more"
      />
    </div>
  );
}
