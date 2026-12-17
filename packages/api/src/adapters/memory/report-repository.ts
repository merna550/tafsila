/** In-memory report log for tests and `pnpm api:test`: filters by owner as RLS does and hands out numbers like the counter row. */
import { cairoDay } from "../../domain/cairo-day";
import type { ClientLedger } from "../../domain/reports";
import type { ReportPermission, ReportRepository, StoredReport } from "../../ports/report-repository";
import { newestFirst, type MemoryOptions, type MemoryStore, type ReportRow } from "./memory-store";

/** What a memory repository can be told: which permissions the caller lacks. */
export interface MemoryReportOptions extends MemoryOptions {
  /** Permissions every caller is refused (a team member without `money`, #442). */
  readonly denied?: readonly ReportPermission[];
}

/**
 * Removes the owner from a row.
 *
 * @param row - Stored row.
 * @returns The stored report.
 */
function toStored(row: ReportRow): StoredReport {
  const { ownerId, ...report } = row;
  return ownerId === "" ? row : report;
}

/**
 * Creates the in-memory report repository.
 *
 * @param store - Shared fake database.
 * @param options - Time and id sources and the denied permissions.
 * @returns A ReportRepository.
 */
export function createMemoryReportRepository(
  store: MemoryStore,
  options: MemoryReportOptions = {},
): ReportRepository {
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? (() => crypto.randomUUID());
  return {
    can: (_ctx, permission) => Promise.resolve(!options.denied?.includes(permission)),
    clientLedger(ctx, clientId): Promise<ClientLedger> {
      const orders = store.orders.filter((o) => o.ownerId === ctx.userId && o.clientId === clientId);
      const ids = new Set(orders.map((o) => o.id));
      return Promise.resolve({
        orders: orders.map((o) => ({
          id: o.id,
          number: o.number,
          title: o.title,
          stage: o.stage,
          createdOn: cairoDay(new Date(o.createdAt)),
          pricePiastres: o.pricePiastres,
        })),
        payments: store.orderPayments
          .filter((p) => p.ownerId === ctx.userId && ids.has(p.orderId) && p.voidedAt === null)
          .map((p) => ({
            id: p.id,
            orderId: p.orderId,
            paidOn: p.paidOn,
            method: p.method,
            amountPiastres: p.amountPiastres,
            note: p.note,
          })),
      });
    },
    issue(ctx, input) {
      const key = `${ctx.userId}|${input.year}`;
      const seq = (store.reportCounters.get(key) ?? 0) + 1;
      store.reportCounters.set(key, seq);
      const row: ReportRow = {
        id: newId(),
        ownerId: ctx.userId,
        ...input,
        seq,
        createdAt: now().toISOString(),
      };
      store.reports.push(row);
      return Promise.resolve(toStored(row));
    },
    list(ctx, { limit, offset }) {
      const own = newestFirst(store.reports.filter((row) => row.ownerId === ctx.userId));
      const rows = own.slice(offset, offset + limit).map((row) => ({
        ...toStored(row),
        clientName: store.clients.find((c) => c.id === row.clientId)?.name ?? null,
      }));
      return Promise.resolve({ rows, total: own.length });
    },
    get(ctx, id) {
      const row = store.reports.find((r) => r.id === id && r.ownerId === ctx.userId);
      return Promise.resolve(row ? toStored(row) : undefined);
    },
  };
}
