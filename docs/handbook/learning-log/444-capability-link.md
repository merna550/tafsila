---
date: "2026-12-21"
issue: "#444"
title: "A link that is its own key"
---

The approval page has no login: the long random token in the address is the only credential. That is safe only if the token cannot be guessed (128 random bits), is never stored (we keep its SHA-256), and every way of failing looks identical (wrong, expired and replaced links all answer the same 404, so nobody can probe). The database does the part that matters: the stage moves once under a row lock, expiry uses the clock the API passes in, and nothing is writable except through four private functions. The same care goes to logs: a driver error repeats its bound values, so the repository rewrites it, and Sentry URLs mask the token.

Read: [Client approval tutorial](../../backend/tutorials/client-approval.md)
