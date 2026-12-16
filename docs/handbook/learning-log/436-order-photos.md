---
date: "2026-12-18"
issue: "#436"
title: "A path stored in a row is data, not proof"
---

Order photos reuse the design-photo pattern: private bucket, signed upload and read URLs. One thing is new. The API signs with a key that can read every file, and a signed-in user is allowed to write any text into their own `photo_paths` column, so a hand-written path could point at someone else's photo. The service therefore signs only paths inside `<owner>/<order>/`. Files are also removed through the Storage API, not SQL, because Storage forbids deleting its rows from SQL.

Read: [Design photos tutorial](../../backend/tutorials/design-photos.md)
