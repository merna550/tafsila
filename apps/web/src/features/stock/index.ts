/** Public entry of the stock feature: the screen, the dialog and hooks the order page reuses, and the order picker option type. */
export { StockScreen, type StockScreenProps } from "./StockScreen";
export { MovementDialog } from "./MovementDialog";
export type { StockOrderOption } from "./components/StockOrderOption";
export { useQuantityText } from "./model/quantity-text";
export { useOrderStockUses, useStockItems } from "./hooks/use-stock";
