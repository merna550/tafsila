# Plan #543: new pattern start screen

The approved plan is the comment on issue #543 (entry cards, library panel, file panel, engine picker kept visible, decisions in [ADR-543](../decisions/543-editor-start-screen.md)).

## Deviations

- `OptionCardGroup` was not extended: the entry cards are a feature-local radio group (`EntryCards`) because the card needs a description, a plan badge and a disabled reason, which the shared illustration card does not model. This avoids a shared-component change and new Storybook snapshots.
- `StartCards` and its test were deleted; the screen was renamed `NewPatternScreen` (was `CategoryStepScreen`).
- The `?mode=` parameter accepts only live modes (library, file).
