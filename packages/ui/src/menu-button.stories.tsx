import type { Meta, StoryObj } from "@storybook/react-vite";
import { MenuButton, type MenuButtonItem } from "./menu-button";

const meta: Meta = { title: "Overlays/Menu button" };
export default meta;
type Story = StoryObj;

const TEXT = {
  ar: { edit: "تعديل", undo: "تراجع", redo: "إعادة", snap: "التقاط", remove: "حذف النقطة" },
  en: { edit: "Edit", undo: "Undo", redo: "Redo", snap: "Snapping", remove: "Delete the node" },
};

/**
 * Does nothing: the story shows the look.
 *
 * @returns Nothing.
 */
const noop = (): void => undefined;

export const Open: Story = {
  render: (_, context) => {
    const isEnglish = context.globals.direction === "ltr";
    const text = isEnglish ? TEXT.en : TEXT.ar;
    const items: MenuButtonItem[] = [
      { key: "undo", label: text.undo, shortcut: "Ctrl+Z", onSelect: noop },
      { key: "redo", label: text.redo, shortcut: "Ctrl+Shift+Z", onSelect: noop, disabled: true },
      { key: "snap", label: text.snap, checked: true, onSelect: noop, startsGroup: true },
      {
        key: "remove",
        label: text.remove,
        shortcut: "Del",
        onSelect: noop,
        tone: "danger",
        startsGroup: true,
      },
    ];
    return <MenuButton defaultOpen label={text.edit} items={items} dir={isEnglish ? "ltr" : "rtl"} />;
  },
};
