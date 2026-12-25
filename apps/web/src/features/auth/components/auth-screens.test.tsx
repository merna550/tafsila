import type { AnchorHTMLAttributes } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { AuthShell } from "./AuthShell";
import { AuthSwitchLink } from "./AuthSwitchLink";
import { CheckEmailNotice } from "./CheckEmailNotice";

// next-intl's navigation helpers need the Next runtime; a plain anchor is enough to test the markup.
vi.mock("@/shared/i18n", () => ({
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
  LocaleSwitch: () => <a data-testid="locale-switch" href="/" />,
}));

describe("auth screen pieces", () => {
  it.each(["ar", "en"] as const)(
    "frames the screen in the workshop theme with the logo and the terms line (%s)",
    (locale) => {
      const html = renderWithIntl(<AuthShell>page</AuthShell>, locale);
      expect(html).toContain('data-brand="workshop"');
      expect(html).toContain('data-testid="locale-switch"');
      expect(html).toContain(locale === "ar" ? "تفصيلة" : "Tafsila");
      expect(html).toContain(locale === "ar" ? "شروط الاستخدام" : "terms of use");
      expect(html).not.toContain('<a href="#');
    },
  );

  it("links sign-in to sign-up and sign-up back to sign-in", () => {
    const signIn = renderWithIntl(<AuthSwitchLink active="signIn" />, "en");
    expect(signIn).toContain('href="/sign-up"');
    expect(signIn).toContain("Create account");
    const signUp = renderWithIntl(<AuthSwitchLink active="signUp" />, "en");
    expect(signUp).toContain('href="/sign-in"');
    expect(signUp).toContain("Sign in");
  });

  it("says where the mail went without saying whether the address had an account", () => {
    const confirm = renderWithIntl(<CheckEmailNotice email="mona@example.com" kind="confirm" />, "ar");
    expect(confirm).toContain("mona@example.com");
    expect(confirm).toContain("تحقق من البريد الإلكتروني");
    const reset = renderWithIntl(<CheckEmailNotice email="mona@example.com" kind="reset" />, "en");
    expect(reset).toContain("If mona@example.com is registered with us");
    expect(reset).not.toContain("not registered");
  });
});
