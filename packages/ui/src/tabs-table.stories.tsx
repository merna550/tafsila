import type { Meta, StoryObj } from "@storybook/react-vite";
import { sampleFor } from "./sample-text";
import { Tabs } from "./tabs";

const meta: Meta = { title: "Display/Tabs and Table" };
export default meta;
type Story = StoryObj;

export const TabsStory: Story = {
  name: "Tabs",
  render: (_, context) => {
    const text = sampleFor(context);
    return (
      <Tabs
        label={text.title}
        dir={context.globals.direction === "ltr" ? "ltr" : "rtl"}
        items={[
          { value: "a", label: text.tabs[0], content: text.body },
          { value: "b", label: text.tabs[1], content: text.hint },
        ]}
      />
    );
  },
};
