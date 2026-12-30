import type { DiscoveryLogEntryBody } from "./discovery-log-entry-body";

/** Entrada do log de descoberta assinada pela chave P-256 do próprio dispositivo autora. */
export type SignedDiscoveryEntry = {
  body: DiscoveryLogEntryBody;
  id: string;
  signature: string;
};
