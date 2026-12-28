# ADR-543 · 2026-12-28 · New pattern start screen: three entry cards, engine picker stays visible

**Context:** Merna approved the board "EditorStart" to replace the start screen of `/designs/new`. The full editor (#540) and file import do not exist yet.

**Decision:**

- `/designs/new` stays one page (`?clientId=` and `?mode=` in the address). Three entry cards as a radio group: from scratch, from one of my designs, from a photo or file. The open card defaults to the library when the user has designs, else the file card.
- "From scratch" is shown disabled with visible "Soon" and an accessible reason until the editor (#540) exists. Its sheet-setup form is built there.
- "From one of my designs" lists the user's designs (title search, load more) and opens `/designs/{id}`.
- "From a photo or file": the live path is the photo-with-AI step (`/designs/new/photos`, unchanged). PDF, DXF, SVG and camera tracing are shown disabled with "Soon". Files are not carried between routes, so the drop zone is a link.
- The engine garment picker (`CategoryStep`, creates a design) is its own section below the cards, always visible.
- Plan badges (free, pro, workshop) are labels only, no enforcement (#535).
- Arabic copy follows `docs/design/copy.md`, not the board's Gulf wording; `OptionIllustration` replaces the board's hand drawings.

**Reason:** cheap to reverse; no data, schema or API change.
