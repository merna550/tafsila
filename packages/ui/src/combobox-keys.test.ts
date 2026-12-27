import { describe, expect, it } from "vitest";
import { comboboxKey } from "./combobox-keys";

const closed = { open: false, active: -1, count: 3 };
const opened = { open: true, active: 1, count: 3 };

describe("comboboxKey", () => {
  it("opens the list on the first arrow down and highlights the first row", () => {
    expect(comboboxKey({ ...closed, key: "ArrowDown" })).toMatchObject({
      open: true,
      active: 0,
      consume: true,
    });
  });

  it("moves down and wraps to the first row", () => {
    expect(comboboxKey({ ...opened, key: "ArrowDown" }).active).toBe(2);
    expect(comboboxKey({ ...opened, active: 2, key: "ArrowDown" }).active).toBe(0);
  });

  it("moves up and wraps to the last row, starting from the last when closed", () => {
    expect(comboboxKey({ ...opened, key: "ArrowUp" }).active).toBe(0);
    expect(comboboxKey({ ...opened, active: 0, key: "ArrowUp" }).active).toBe(2);
    expect(comboboxKey({ ...closed, key: "ArrowUp" })).toMatchObject({ open: true, active: 2 });
  });

  it("does nothing on an arrow when there are no rows", () => {
    expect(comboboxKey({ ...closed, count: 0, key: "ArrowDown" })).toMatchObject({
      open: false,
      consume: false,
    });
  });

  it("picks the highlighted row on Enter and keeps the form from submitting", () => {
    expect(comboboxKey({ ...opened, key: "Enter" })).toMatchObject({
      open: false,
      pick: true,
      consume: true,
    });
  });

  it("swallows Enter on an open list with no highlighted row, so the form still does not submit", () => {
    expect(comboboxKey({ ...opened, active: -1, key: "Enter" })).toMatchObject({
      pick: false,
      consume: true,
    });
  });

  it("lets Enter through when the list is closed", () => {
    expect(comboboxKey({ ...closed, key: "Enter" })).toMatchObject({ pick: false, consume: false });
  });

  it("closes only the list on Escape, and lets Escape through when it is closed", () => {
    expect(comboboxKey({ ...opened, key: "Escape" })).toMatchObject({ open: false, consume: true });
    expect(comboboxKey({ ...closed, key: "Escape" }).consume).toBe(false);
  });

  it("closes on Tab without keeping the focus", () => {
    expect(comboboxKey({ ...opened, key: "Tab" })).toMatchObject({ open: false, consume: false });
  });
});
