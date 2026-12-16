/** One order the person can pick when using stock: its id and the text to show ("#12 · Evening dress · Mona"). */
export interface StockOrderOption {
  /** Order id. */
  readonly id: string;
  /** Text shown in the picker. */
  readonly label: string;
}
