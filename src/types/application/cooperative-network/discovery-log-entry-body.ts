import type { BrowserCapabilities } from "./browser-capabilities";
import type { BrowserPublicJwk } from "./browser-public-jwk";
import type { DiscoveryEntryKind } from "./discovery-entry-kind";

/**
 * Corpo imutável de uma entrada do log de descoberta (etapa I). Cada dispositivo assina e
 * versiona as próprias entradas; o id é o SHA-256 do corpo canônico e nunca muda.
 */
export type DiscoveryLogEntryBody = {
  protocol: "enois-discovery:v1";
  nodeId: string;
  version: number;
  kind: DiscoveryEntryKind;
  displayName: string | null;
  publicKey: BrowserPublicJwk | null;
  keyThumbprint: string | null;
  capabilities: Partial<BrowserCapabilities> | null;
  runtimeVersion: string | null;
  issuedAt: number;
  expiresAt: number | null;
};
