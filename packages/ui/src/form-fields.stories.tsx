import type { Meta, StoryObj } from "@storybook/react-vite";
import { FormField } from "./form-field";
import { Input } from "./input";
import { sampleFor, sizeOptions } from "./sample-text";
import { Button } from "./button";
import { Select, SelectEmpty } from "./select";
import { Textarea } from "./textarea";

const meta: Meta = { title: "Forms/Text fields" };
export default meta;
type Story = StoryObj;

export const InputWithHint: Story = {
  render: (_, context) => (
    <FormField label={sampleFor(context).name} hint={sampleFor(context).hint}>
      {(control) => <Input {...control} />}
    </FormField>
  ),
};

export const InputWithError: Story = {
  render: (_, context) => (
    <FormField label={sampleFor(context).name} error={sampleFor(context).error}>
      {(control) => <Input {...control} defaultValue="x" />}
    </FormField>
  ),
};

export const MultiLine: Story = {
  render: (_, context) => (
    <FormField label={sampleFor(context).notes} hint={sampleFor(context).hint}>
      {(control) => <Textarea {...control} />}
    </FormField>
  ),
};

export const Dropdown: Story = {
  render: (_, context) => (
    <FormField label={sampleFor(context).pick} error={sampleFor(context).error}>
      {(control) => (
        <Select
          {...control}
          dir={context.globals.direction === "ltr" ? "ltr" : "rtl"}
          placeholder={sampleFor(context).pick}
          options={sizeOptions(sampleFor(context))}
        />
      )}
    </FormField>
  ),
};

/** The open list of a select with no options: the label plus an action slot (a closed select shows nothing different). */
export const EmptySelect: Story = {
  render: (_, context) => (
    <div className="max-w-xs rounded-md border border-line bg-surface shadow-popover">
      <SelectEmpty
        label={sampleFor(context).noOptions}
        action={<Button variant="secondary">{sampleFor(context).add}</Button>}
      />
    </div>
  ),
};
