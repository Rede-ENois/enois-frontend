import type { DiscoveryMessageType } from "./discovery-message-type";
import type { SignedDiscoveryEntry } from "./signed-discovery-entry";

/** Corpo assinado do envelope de descoberta, amarrado ao remetente, destinatário e prazo. */
export type DiscoveryMessageBody = {
  type: DiscoveryMessageType;
  requestId: string;
  fromNodeId: string;
  toNodeId: string;
  issuedAt: number;
  expiresAt: number;
  entries: SignedDiscoveryEntry[];
};
