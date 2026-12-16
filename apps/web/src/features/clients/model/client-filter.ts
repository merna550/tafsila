/** The filter chips of the clients list: the API's `filter` values plus "all". */
import type { ListClientsQuery } from "@tafsila/schemas";

/** The summary filter the API takes; undefined shows everyone. */
export type ClientsFilter = ListClientsQuery["filter"];

/** One chip: an API filter or "all". */
export type ClientsChip = NonNullable<ClientsFilter> | "all";
