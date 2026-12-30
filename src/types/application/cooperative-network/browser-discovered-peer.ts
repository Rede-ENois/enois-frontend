import type { BrowserCapabilities } from "./browser-capabilities";

/**
 * Anúncio válido e não expirado de um dispositivo descoberto pelo log replicado (etapa I),
 * próprio para a UI e para a camada de continuidade.
 */
export type BrowserDiscoveredPeer = {
  nodeId: string;
  displayName: string;
  capabilities: Partial<BrowserCapabilities>;
  runtimeVersion: string;
  version: number;
  issuedAt: number;
  expiresAt: number;
};
