import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ReactElement } from "react";
import { Combobox, type ComboboxOption } from "./combobox";
import { FormField } from "./form-field";

const meta: Meta = { title: "Forms/Combobox" };
export default meta;
type Story = StoryObj;

const OPTIONS: readonly ComboboxOption[] = [
  { value: "1", label: "Satin · Navy", detail: "3.2 m left" },
  { value: "2", label: "Crepe · Black", detail: "18 m left" },
  { value: "3", label: "Linen · Sand", detail: "0 m left" },
];

const OPTIONS_AR: readonly ComboboxOption[] = [
  { value: "1", label: "ساتان · كحلي", detail: "متبقي 3.2 م" },
  { value: "2", label: "كريب · أسود", detail: "متبقي 18 م" },
  { value: "3", label: "كتان · رملي", detail: "متبقي 0 م" },
];

/**
 * A combobox that starts open on its first row, so a snapshot shows the list.
 *
 * @param props - Direction and text.
 * @returns The field.
 */
function Demo({ dir }: Readonly<{ dir: "rtl" | "ltr" }>): ReactElement {
  const [text, setText] = useState("");
  const options = dir === "rtl" ? OPTIONS_AR : OPTIONS;
  return (
    <div className="h-72 max-w-sm">
      <FormField label={dir === "rtl" ? "القماش" : "Fabric"}>
        {(control) => (
          <Combobox
            {...control}
            dir={dir}
            value={text}
            onValueChange={setText}
            options={options}
            onSelectOption={(option) => setText(option.label)}
            listLabel={dir === "rtl" ? "الأقمشة" : "Fabrics"}
            action={{ label: dir === "rtl" ? "أضيفي إلى المخزن" : "Add to stock", onSelect: () => undefined }}
          />
        )}
      </FormField>
    </div>
  );
}

export const Ltr: Story = { render: () => <Demo dir="ltr" /> };
export const Rtl: Story = { render: () => <Demo dir="rtl" /> };
