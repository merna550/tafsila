# ADR-454 · 2026-12-22 · Reports screen: issue on press, WhatsApp as text, print through the browser

**Context:** #454 builds the Reports and ReportPrint boards (FR-WS-12, FR-WS-13) on the API of #449 (ADR-449).

**Decision:**

1. **"Send on WhatsApp" opens a `wa.me` link with a short report text** (workshop, number, period, client, totals), no PDF. The browser has no PDF generator and a WhatsApp link cannot attach a file (ADR-410 point 6); "Save as PDF" is the print dialog (ADR-281). Revisit if Merna wants real PDF files.
2. **Print and WhatsApp issue the report first** (number and log entry, `sentVia` set); the preview takes no number. A double press is blocked while the issue runs.
3. **The print page is `/reports/[id]/print`**, in its own route group without the sidebar, opened for any logged report (also from "previous reports"). `?auto=1` opens the print dialog once the sheet is drawn.
4. **Preview and print draw one component (`ReportSheet`)**, so they cannot differ; A4 comes from `@page { size: A4 }`, a repeated heading row and rows that never split.
5. **Presets are Cairo days:** last month = whole previous month; 3 months = first of the month two back to today; this year = 1 Jan to today; since the first order = oldest order (of the client, or of the workshop for income) capped to 366 days with a visible note.
6. **Money kinds hide after a 403:** a 403 on the statement or income preview shows the shared forbidden message and hides the other money kind; the measurement card needs no `money`.
7. **The include switches are the API's four parts**, shown per kind; the board's "measurements" and "logo and details" switches have no API field and are dropped.

**Reason:** the smallest path that matches the API and the print approach already in use, with nothing generated in the browser.
**Alternatives:** a client-side PDF library (weight, Arabic shaping); a server PDF (new service, paid tier risk).
