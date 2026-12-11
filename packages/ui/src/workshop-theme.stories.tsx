import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "./button";
import { Link } from "./link";
import { sampleFor } from "./sample-text";

const meta: Meta = { title: "Theme/Workshop" };
export default meta;
type Story = StoryObj;

/** The same components in the base theme (teal) and inside `data-brand="workshop"` (indigo), side by side. */
export const BaseAndWorkshop: Story = {
  render: (_, context) => {
    const text = sampleFor(context);
    const sample = (
      <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-6">
        <h2 className="text-lg font-semibold">{text.title}</h2>
        <p className="text-muted">{text.body}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button>{text.send}</Button>
          <Button variant="secondary">{text.send}</Button>
          <Button variant="danger">{text.send}</Button>
          <Link href="#">{text.link}</Link>
        </div>
      </div>
    );
    return (
      <div className="flex flex-col gap-6">
        <div>{sample}</div>
        <div data-brand="workshop" className="rounded-lg p-4">
          {sample}
        </div>
      </div>
    );
  },
};
