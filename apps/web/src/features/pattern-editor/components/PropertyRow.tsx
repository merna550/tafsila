/** The building blocks of the property panel: a titled group and a label with its value (issue #550). */
import type { ReactElement, ReactNode } from "react";

/**
 * A group of properties.
 *
 * @param props - Component props.
 * @param props.title - The heading.
 * @param props.detail - A short text at the end of the heading, such as the name of the edge.
 * @param props.children - The rows.
 * @returns The group.
 */
export function PropertyGroup({
  title,
  detail,
  children,
}: Readonly<{ title: string; detail?: string; children: ReactNode }>): ReactElement {
  return (
    <section className="flex flex-col gap-2.5 border-b border-line px-4 pb-4">
      <h2 className="flex justify-between gap-2 text-sm font-semibold text-muted">
        <span>{title}</span>
        {detail === undefined ? null : <span>{detail}</span>}
      </h2>
      {children}
    </section>
  );
}

/**
 * A label with a value that is only read.
 *
 * @param props - Component props.
 * @param props.label - The label.
 * @param props.value - The value.
 * @returns The row.
 */
export function PropertyRow({ label, value }: Readonly<{ label: string; value: string }>): ReactElement {
  return (
    <p className="flex justify-between gap-3 text-sm">
      <span className="text-muted">{label}</span>
      <span className="font-semibold text-text">{value}</span>
    </p>
  );
}
