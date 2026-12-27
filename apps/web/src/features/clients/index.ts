/** Public entry of the clients feature: the two screens, the list pieces the workshop gallery shows, and the single-client hook other features need. */
export { ClientProfileScreen } from "./ClientProfileScreen";
export { ClientsScreen } from "./ClientsScreen";
export { ClientsHeading } from "./components/ClientsHeading";
export { ClientsList } from "./components/ClientsList";
export type { ClientsChip } from "./model/client-filter";
export type { ClientRowView } from "./model/client-view";
export type { ClientProfileSlots } from "./components/profile/profile-slots";
export { useClient } from "./hooks/use-client";
export { useClients } from "./hooks/use-clients";
export { useClientMeasurementSets } from "./hooks/use-client-measurement-sets";
export { clientKeys } from "./hooks/query-keys";
export { useCardMeasurementSet } from "./components/measurement-set-context";
