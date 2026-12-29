import type { BrowserCapabilities } from "./browser-capabilities";
import type { BrowserCredential } from "./browser-credential";
import type { BrowserNodeLimits } from "./browser-node-limits";
import type { BrowserNodeStatus } from "./browser-node-status";
import type { BrowserPublicJwk } from "./browser-public-jwk";

/**
 * Identidade local de um dispositivo BROWSER, por conta dona.
 *
 * <p>A chave privada é um `CryptoKey` não exportável e só existe dentro do IndexedDB (clonada
 * pelo navegador sem virar texto). `optedIn` é a decisão explícita da pessoa: sem ele o runtime
 * carrega o registro, mostra o estado, mas não registra nem manda heartbeat.</p>
 */
export type BrowserDeviceIdentity = {
  version: 1;
  ownerUserId: string;
  privateKey: CryptoKey;
  publicKey: CryptoKey;
  publicJwk: BrowserPublicJwk;
  thumbprint: string;
  nodeId: string | null;
  displayName: string | null;
  credential: BrowserCredential | null;
  limits: BrowserNodeLimits;
  capabilities: BrowserCapabilities;
  runtimeVersion: string;
  optedIn: boolean;
  serverStatus: BrowserNodeStatus | null;
  registeredAt: string | null;
  lastHeartbeatAt: string | null;
};
