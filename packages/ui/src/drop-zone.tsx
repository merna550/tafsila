"use client";
/** DropZone: the dashed area where files are dropped or chosen, and the hook that listens for the drop. */
import { useState, type DragEvent, type ReactElement, type ReactNode } from "react";
import { cx } from "./styles";

/** Handlers for the element that takes the drop; it may be larger than the zone. */
export interface FileDropProps {
  /** Marks the area as one that takes files. */
  readonly onDragOver: (event: DragEvent) => void;
  /** Ends the mark. */
  readonly onDragLeave: () => void;
  /** Hands over the files. */
  readonly onDrop: (event: DragEvent) => void;
}

/**
 * Listens for files dropped on an element.
 *
 * @param onFiles - Called with the dropped files.
 * @param disabled - While true a drop does nothing; the browser still does not open the file.
 * @returns Whether a file is over the element, and the handlers to spread on it.
 * @example
 * const [isDragging, dropProps] = useFileDrop(add, busy);
 */
export function useFileDrop(
  onFiles: (files: readonly File[]) => void,
  disabled = false,
): readonly [isDragging: boolean, dropProps: FileDropProps] {
  const [isDragging, setIsDragging] = useState(false);
  return [
    isDragging,
    {
      onDragOver: (event) => {
        event.preventDefault();
        setIsDragging(true);
      },
      onDragLeave: () => setIsDragging(false),
      onDrop: (event) => {
        event.preventDefault();
        setIsDragging(false);
        const files = [...event.dataTransfer.files];
        if (!disabled && files.length > 0) onFiles(files);
      },
    },
  ];
}

/** Props for {@link DropZone}. */
export interface DropZoneProps {
  /** Whether a file is over the zone. */
  readonly isDragging: boolean;
  /** Heading or first line (already translated). */
  readonly title: ReactNode;
  /** What may be dropped (already translated). */
  readonly hint: ReactNode;
  /** Optional picture above the title. */
  readonly icon?: ReactNode;
  /** The button that opens the file picker. */
  readonly children: ReactNode;
}

/**
 * Renders the dashed zone.
 *
 * @param props - The drag state, texts, icon and button.
 * @returns The zone.
 * @example
 * <DropZone isDragging={isDragging} title={t("drop")} hint={t("limit")}><Button onClick={choose}>{t("choose")}</Button></DropZone>
 */
export function DropZone({ isDragging, title, hint, icon, children }: Readonly<DropZoneProps>): ReactElement {
  return (
    <div
      className={cx(
        "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-5 py-10 text-center",
        isDragging ? "border-primary bg-surface-hover" : "border-border bg-primary-soft",
      )}
    >
      {icon}
      {title}
      <p className="m-0 max-w-md text-base text-muted">{hint}</p>
      {children}
    </div>
  );
}
