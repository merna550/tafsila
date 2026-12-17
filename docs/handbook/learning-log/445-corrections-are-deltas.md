---
date: "2026-12-17"
issue: "#445"
title: "A correction is a number, not a drawing"
---

At the fitting the tailor pins the dress and notes "waist: 2 cm less". The screen stores exactly that: a measurement name, a signed change in millimetres and a note. It never touches a point of the pattern. Pressing "apply" adds the changes to the measurements of the version the order uses and asks the engine to draw again, so the geometry still comes from one place (ADR-002). The screen saves the rows a moment after the last tap (a debounce), so the preview of the changed pieces always comes from the server's copy; a refused pattern saves nothing at all.

Read: [ADR-445](../../decisions/445-fit-corrections.md)
