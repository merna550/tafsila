---
date: "2026-12-27"
issue: "#523"
title: "Renewing UI snapshots from GitHub Actions"
---

A manual workflow regenerates the Storybook snapshots on Linux and commits only the snapshot folder, so no Docker is needed locally; a push made with `GITHUB_TOKEN` does not start PR checks, so a real follow-up commit re-runs CI.

Read: [Storybook](../tech/storybook.md)
