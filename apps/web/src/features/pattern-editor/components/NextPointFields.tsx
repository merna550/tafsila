"use client";
/** The next point by numbers (FR-EDIT-06): length and angle, or the size of a rectangle or circle. Enter in a field adds it. */
import type { Point } from "@tafsila/schemas";
import { Button, FormField, Input } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type SubmitEvent, type ReactElement } from "react";
import { parseCm, parseDecimal } from "../model/cm-input";
import { pointAfter, type Sketch } from "../model/sketch";
import type { DrawTool } from "../model/types";
import { PropertyGroup } from "./PropertyRow";

/** One number that is asked for. */
interface NumberField {
  /** Message key of its label. */
  readonly key: "x" | "y" | "length" | "angle" | "width" | "height" | "radius";
  /** Whether it must be above zero. */
  readonly isSize?: boolean;
}

/** The numbers of one step, and the point they give. */
interface PointForm {
  /** Message key of the title. */
  readonly title: "firstPoint" | "nextPoint" | "exactSize";
  /** The numbers. */
  readonly fields: readonly NumberField[];
  /** The point; lengths in mm, angles in degrees. */
  readonly toPoint: (first: number, second: number) => Point;
}

/**
 * Chooses the numbers for the next step.
 *
 * @param tool - The tool.
 * @param last - The last point, if any.
 * @returns The form.
 */
function formOf(tool: DrawTool, last: Point | undefined): PointForm {
  if (!last)
    return { title: "firstPoint", fields: [{ key: "x" }, { key: "y" }], toPoint: (x, y) => ({ x, y }) };
  if (tool === "rectangle")
    return {
      title: "exactSize",
      fields: [
        { key: "width", isSize: true },
        { key: "height", isSize: true },
      ],
      toPoint: (width, height) => ({ x: last.x + width, y: last.y + height }),
    };
  if (tool === "circle")
    return {
      title: "exactSize",
      fields: [{ key: "radius", isSize: true }],
      toPoint: (radius) => ({ x: last.x + radius, y: last.y }),
    };
  return {
    title: "nextPoint",
    fields: [{ key: "length", isSize: true }, { key: "angle" }],
    toPoint: (mm, deg) => pointAfter(last, mm, deg),
  };
}

/**
 * Reads one field.
 *
 * @param field - The field.
 * @param text - What was typed.
 * @returns The number, or the message key of what is wrong.
 */
function readField(field: NumberField, text: string): number | "needsNumber" | "needsPositive" {
  const value = field.key === "angle" ? parseDecimal(text) : parseCm(text);
  if (value === null) return "needsNumber";
  return field.isSize && value <= 0 ? "needsPositive" : value;
}

/**
 * One field of the form.
 *
 * @param props - Component props.
 * @param props.name - Which number.
 * @param props.problem - What was read when the form was sent; a text is a problem.
 * @param props.text - What was typed.
 * @param props.onText - Keeps it.
 * @returns The field.
 */
function NumberInput({
  name,
  problem,
  text,
  onText,
}: Readonly<{
  name: NumberField["key"];
  problem: ReturnType<typeof readField> | undefined;
  text: string;
  onText: (text: string) => void;
}>): ReactElement {
  const t = useTranslations("patternEditor.draw");
  const places = useTranslations("patternEditor.properties");
  return (
    <FormField
      label={name === "x" || name === "y" ? places(name) : t(name)}
      error={typeof problem === "string" ? t(problem) : undefined}
    >
      {(control) => (
        <Input
          {...control}
          dir="ltr"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={(e) => onText(e.target.value)}
          data-testid={`next-${name}`}
        />
      )}
    </FormField>
  );
}

/** Props of {@link NextPointFields}. */
interface NextPointFieldsProps {
  /** What is drawn. */
  readonly sketch: Sketch;
  /** Sets the point. */
  readonly onAdd: (at: Point) => void;
}

/**
 * Renders the form for the next step. After a point the first field has the focus again, so a whole piece can be typed.
 *
 * @param props - What is drawn and what sets a point.
 * @returns The group.
 */
export function NextPointFields({ sketch, onAdd }: Readonly<NextPointFieldsProps>): ReactElement {
  const t = useTranslations("patternEditor.draw");
  const [texts, setTexts] = useState<Partial<Record<NumberField["key"], string>>>({});
  const [isTried, setIsTried] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const isTyping = useRef(false);
  const count = sketch.points.length;
  useEffect(() => {
    // The fields of the next step can be other ones, so the focus moves after they are there.
    if (isTyping.current) form.current?.querySelector("input")?.focus();
    isTyping.current = false;
  }, [count]);
  const { title, fields, toPoint } = formOf(sketch.tool, sketch.points.at(-1)?.at);
  const values = fields.map((field) => readField(field, texts[field.key] ?? ""));
  /**
   * Adds the point when every number is right.
   *
   * @param e - The submit event.
   * @returns Nothing.
   */
  function submit(e: SubmitEvent): void {
    e.preventDefault();
    const [first, second = 0] = values;
    if (typeof first !== "number" || typeof second !== "number") return setIsTried(true);
    isTyping.current = true;
    onAdd(toPoint(first, second));
    setTexts({});
    setIsTried(false);
  }
  return (
    <PropertyGroup title={t(title)}>
      <form
        ref={form}
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-2.5"
        data-testid="next-point"
      >
        <div className="grid grid-cols-2 gap-3">
          {fields.map(({ key }, i) => (
            <NumberInput
              key={key}
              name={key}
              problem={isTried ? values[i] : undefined}
              text={texts[key] ?? ""}
              onText={(text) => setTexts({ ...texts, [key]: text })}
            />
          ))}
        </div>
        {title === "nextPoint" ? <p className="text-sm text-muted">{t("angleHint")}</p> : null}
        <Button type="submit" variant="secondary" className="text-sm!">
          {t(title === "exactSize" ? "make" : "add")}
        </Button>
      </form>
    </PropertyGroup>
  );
}
