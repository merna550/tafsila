/** The new design route: composes the start screen with the optional client and card from the URL. */
import type { ReactElement } from "react";
import { NewPatternScreen, parseEditorQuery } from "@/features/design-picker";

/**
 * Renders the start screen.
 *
 * @param props - Route props.
 * @param props.searchParams - Holds `clientId` and `mode`.
 * @returns The page.
 */
export default async function NewDesignPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>): Promise<ReactElement> {
  const { clientId, mode } = parseEditorQuery(await searchParams);
  return (
    <NewPatternScreen
      {...(clientId === undefined ? {} : { clientId })}
      {...(mode === undefined ? {} : { mode })}
    />
  );
}
