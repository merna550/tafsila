/** One order the person can pick when using stock: its id and the text to show ("#12 · Evening dress · Mona"). */
export interface StockOrderOption {
  /** Order id. */
  readonly id: string;
  /** Text shown in the picker. */
  readonly label: string;
  /** Short number text ("#1001"); with `title` and `client` it lets the dialog show the order as a card. */
  readonly number?: string;
  /** The piece's title. */
  readonly title?: string;
  /** The client's name. */
  readonly client?: string;
}
