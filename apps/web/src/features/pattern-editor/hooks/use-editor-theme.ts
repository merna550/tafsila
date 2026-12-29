"use client";
/** Hook for the dark or light look of the editor: dark at first, then what this device chose last (decision 550). */
import { useCallback, useEffect, useState } from "react";
import { readJson, writeJson } from "@/shared/storage/safe-storage";
import type { EditorTheme } from "../model/types";

/** Where the choice is kept. */
const STORAGE_KEY = "tafsila.editor.theme";

/**
 * Gives the theme and sets it on <body> while the screen is open, because menus and dialogs render there.
 *
 * @returns The theme and the function that changes it.
 */
export function useEditorTheme(): readonly [EditorTheme, (theme: EditorTheme) => void] {
  const [theme, setTheme] = useState<EditorTheme>("dark");
  useEffect(() => {
    if (readJson(STORAGE_KEY) === "light") setTheme("light");
  }, []);
  useEffect(() => {
    const { dataset } = document.body;
    dataset.brand = "workshop";
    dataset.editorTheme = theme;
    return () => {
      delete dataset.brand;
      delete dataset.editorTheme;
    };
  }, [theme]);
  const choose = useCallback((next: EditorTheme): void => {
    setTheme(next);
    writeJson(STORAGE_KEY, next);
  }, []);
  return [theme, choose];
}
