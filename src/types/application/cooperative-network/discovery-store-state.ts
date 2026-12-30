import type { DiscoveryTrustedPeer } from "./discovery-trusted-peer";
import type { SignedDiscoveryEntry } from "./signed-discovery-entry";

/** Estado persistido da descoberta por dono da sessão: âncoras confiáveis e cabeças do log. */
export type DiscoveryStoreState = {
  version: 1;
  trusted: DiscoveryTrustedPeer[];
  entries: SignedDiscoveryEntry[];
  updatedAt: number;
};
