import type { MenuButtonItem } from "@tafsila/ui";
import { describe, expect, it } from "vitest";
import { phoneMenuGroups } from "./phone-menu";

/**
 * An entry that does nothing.
 *
 * @param key - Its key.
 * @returns The entry.
 */
const item = (key: string): MenuButtonItem => ({ key, label: key, onSelect: () => undefined });

describe("phoneMenuGroups", () => {
  it("leaves out what the phone shows elsewhere, and groups that end up empty", () => {
    const groups = phoneMenuGroups([
      { key: "file", items: [item("save"), item("leave")] },
      { key: "edit", items: [item("undo"), item("remove")] },
      { key: "help", items: [item("keys")] },
    ]);
    expect(groups.map(({ key, items }) => [key, items.map((entry) => entry.key)])).toEqual([
      ["file", ["save"]],
      ["edit", ["remove"]],
    ]);
  });
});
