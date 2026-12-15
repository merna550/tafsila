---
date: "2026-12-15"
issue: "#426"
title: "WhatsApp messages are a link, not an API"
---

A `wa.me/<number>?text=...` link opens WhatsApp with the message ready, so the app needs no Business API and sends nothing itself. The texts sit in `messages/*.json` with the other copy, and a renderer refuses a missing placeholder so a client never sees `{amount}`.

Read: [wa.me link](../glossary.md#wa-me-link), [WhatsApp messages in the frontend docs](../../frontend/README.md#whatsapp-messages-sharedwhatsapp-issue-426)
