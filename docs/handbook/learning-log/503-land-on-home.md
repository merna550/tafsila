---
date: "2026-12-27"
issue: "#503"
title: "One constant decides where sign-in lands"
---

The page after sign-in comes from one constant, `DEFAULT_AFTER_SIGN_IN`; changing it, plus a `redirects()` entry in `next.config.ts` for old bookmarks, moved the landing page without touching every caller.

Read: [Next.js](../tech/nextjs.md)
