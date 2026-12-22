/** Workshop home port: the counts the payment reports do not give (orders per stage, deliveries, clients, appointments). Every method acts for `ctx` only (RLS in the database). */
import type { HomeAppointment, OrderStage } from "@tafsila/schemas";
import type { AuthContext } from "./token-verifier";

/** Cairo days the counts start from. */
export interface HomePeriods {
  /** First day of this week (Saturday). */
  readonly weekStart: string;
  /** First day of this month. */
  readonly monthStart: string;
}

/** Counts of the workshop. */
export interface HomeCounts {
  /** Orders per stage, every stage present. */
  readonly byStage: Record<OrderStage, number>;
  /** Delivered orders whose last move to delivered is on or after the week start (Cairo day). */
  readonly deliveredThisWeek: number;
  /** Clients created on or after the month start (Cairo day). */
  readonly newClients: number;
  /** All clients. */
  readonly totalClients: number;
}

/** Reads the counts and the day's appointments of the caller's workshop. */
export interface WorkshopHomeRepository {
  /**
   * Counts orders per stage, this week's deliveries and the clients.
   *
   * @param ctx - Verified caller.
   * @param periods - Cairo days the weekly and monthly counts start from.
   * @returns The counts.
   */
  counts(ctx: AuthContext, periods: HomePeriods): Promise<HomeCounts>;
  /**
   * The orders whose next appointment falls on a Cairo day, soonest first.
   *
   * @param ctx - Verified caller.
   * @param day - Cairo day, `YYYY-MM-DD`.
   * @returns The appointments.
   */
  appointmentsOn(ctx: AuthContext, day: string): Promise<HomeAppointment[]>;
  /**
   * Whether the caller holds the workshop `money` permission.
   *
   * @param ctx - Verified caller.
   * @returns True when she may see money.
   */
  canSeeMoney(ctx: AuthContext): Promise<boolean>;
}
