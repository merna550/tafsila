"use client";
/** The six tools under the canvas on a phone (board `EditorMobile`; drawing is added by issue #552). */
import { Button, MoreIcon } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useEffect, type ComponentProps, type ReactElement, type ReactNode } from "react";
import type { EditorTool } from "../../model/types";
import { PHONE_DRAW_TOOLS } from "../../model/tools";
import { LayersIcon, ToolIcon } from "../tool-icons";

/** Room a notice leaves for the toolbar. */
const TOAST_INSET = "4rem";

/** Props of {@link PhoneToolbar}. */
interface PhoneToolbarProps {
  /** The tool in use. */
  readonly tool: EditorTool;
  /** Changes the tool. */
  readonly onTool: (tool: EditorTool) => void;
  /** Opens the drawing tools. */
  readonly onDraw: () => void;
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
      className={`min-h-12! min-w-0 flex-1 flex-col gap-0.5! px-1! text-xs! ${isOn ? "" : "text-muted!"}`}
      {...rest}
    >
      {icon}
      {name}
    </Button>
  );
}

/**
 * A button that opens a sheet.
 *
 * @param props - The props of {@link BarButton}.
 * @returns The button.
 */
function SheetButton(props: Readonly<ComponentProps<typeof BarButton>>): ReactElement {
  return <BarButton aria-haspopup="dialog" {...props} />;
}

/** Leaves room for the toolbar under the notices while it is on screen. */
function useToastInset(): void {
  useEffect(() => {
    const { style } = document.body;
    style.setProperty("--toast-inset", TOAST_INSET);
    return () => {
      style.removeProperty("--toast-inset");
    };
  }, []);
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
  onDraw,
  onMeasure,
  onLayers,
  onMore,
}: Readonly<PhoneToolbarProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const drawTool = PHONE_DRAW_TOOLS.find((entry) => entry.tool === tool);
  useToastInset();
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
      <SheetButton
        icon={<ToolIcon name={drawTool?.key ?? "polygon"} />}
        name={t("phone.draw")}
        isOn={drawTool !== undefined}
        onClick={onDraw}
        data-testid="tool-draw"
      />
      <BarButton
        icon={<ToolIcon name="measure" />}
        name={t("tools.measure")}
        aria-label={t("soon", { name: t("tools.measure") })}
        aria-disabled="true"
        onClick={onMeasure}
        data-testid="tool-measure"
      />
      <SheetButton
        icon={<LayersIcon />}
        name={t("phone.layers")}
        onClick={onLayers}
        data-testid="tool-layers"
      />
      <SheetButton
        icon={<MoreIcon className="size-5" />}
        name={t("phone.more")}
        onClick={onMore}
        data-testid="tool-more"
      />
    </div>
  );
}
