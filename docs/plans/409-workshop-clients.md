# Plan #409 · Workshop clients and measurements screens

Plan comment: [issue #409](https://github.com/merna550/tafsila/issues/409#issuecomment-7622137242).

**Reuse:** nothing new is built. The screens already use `packages/ui`, so inside `data-brand="workshop"` (#408) they turn indigo through tokens alone. Only the clients list markup changes, to the canvas `Clients` board: one table card of rows (avatar, name, last measurement, new-pattern action) instead of a two-column grid of cards.

## Deviations

- **Phone column, balance, orders, "has an open order" filters and import-from-phone are not drawn.** The `clients` table has name and notes only; those columns need the orders and payments data of #410, and import needs a contacts API. Drawing them with sample data would be a mock, so they are listed in #410 instead.
- **`ClientProfile` and `Measurements` keep their current layout** and take the new colours and heading font from the theme. The canvas versions are built around the orders, account and patterns tabs and a mannequin with callouts; the tabs depend on #410 and the mannequin overlay is a separate feature. Both get their own follow-up issues once #410 settles the data.
- `NewClient` and `NewMeasurement` are the existing dialog and editor: they follow the theme with no change.
