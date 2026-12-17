/** The query-key prefix of everything the payments page caches (list, summary, outstanding), shared so an order mutation can refresh it without importing the payments feature. */

/** Prefix of the payments page's queries; invalidate it after a payment is recorded or voided. */
export const PAYMENT_REPORTS_KEY = ["payments"] as const;
