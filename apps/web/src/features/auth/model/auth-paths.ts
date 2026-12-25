/** Paths of the public screens that draw their own frame (`AuthShell`), without the language prefix. */
const AUTH_SCREEN_PATHS = ["/sign-in", "/sign-up", "/forgot-password", "/reset-password"] as const;

/**
 * Tells whether a page is one of the shell-framed auth screens.
 *
 * @param pathname - Current path without the language prefix.
 * @returns True for sign-in, sign-up, forgot-password and reset-password.
 */
export function isAuthScreenPath(pathname: string): boolean {
  return AUTH_SCREEN_PATHS.includes(pathname as (typeof AUTH_SCREEN_PATHS)[number]);
}
