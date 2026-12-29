import type { BrowserCapabilities } from "./browser-capabilities";
import type { BrowserChallenge } from "./browser-challenge";
import type { BrowserChallengePurpose } from "./browser-challenge-purpose";
import type { BrowserConsumedPermission } from "./browser-consumed-permission";
import type { BrowserCredential } from "./browser-credential";
import type { BrowserHeartbeat } from "./browser-heartbeat";
import type { BrowserNode } from "./browser-node";
import type { BrowserNodeLimits } from "./browser-node-limits";
import type { BrowserPermission } from "./browser-permission";
import type { BrowserPermissionScope } from "./browser-permission-scope";
import type { BrowserPublicJwk } from "./browser-public-jwk";
import type { BrowserRegistration } from "./browser-registration";

/** Porta entre o runtime do navegador e os contratos HTTP de identidade BROWSER. */
export interface BrowserNodeApi {
  challenge(input: {
    purpose: BrowserChallengePurpose;
    publicKey: BrowserPublicJwk;
    nodeId?: string;
  }): Promise<BrowserChallenge>;
  register(input: {
    displayName: string;
    publicKey: BrowserPublicJwk;
    challengeId: string;
    signature: string;
    runtimeVersion: string;
    limits: BrowserNodeLimits;
    capabilities: BrowserCapabilities;
  }): Promise<BrowserRegistration>;
  renew(input: {
    nodeId: string;
    publicKey: BrowserPublicJwk;
    challengeId: string;
    signature: string;
  }): Promise<BrowserCredential>;
  heartbeat(token: string, runtimeVersion: string): Promise<BrowserHeartbeat>;
  list(): Promise<BrowserNode[]>;
  updateLimits(nodeId: string, patch: Partial<BrowserNodeLimits>): Promise<BrowserNode>;
  revoke(nodeId: string): Promise<BrowserNode>;

  /** Rotas de sessão (Control Plane): conceder, listar e revogar permissão de um nó próprio. */
  permissions(nodeId: string): Promise<BrowserPermission[]>;
  grantPermission(
    nodeId: string,
    scope: BrowserPermissionScope,
    ttlSeconds?: number,
  ): Promise<BrowserPermission>;
  revokePermission(nodeId: string, permissionId: string): Promise<BrowserPermission>;

  /** Rotas públicas do dispositivo (credencial bearer curta, sem cookie de sessão). */
  myPermissions(): Promise<BrowserPermission[]>;
  consumePermission(
    token: string,
    input: {
      permissionId: string;
      scope: BrowserPermissionScope;
      generation: number;
      useNonce: string;
    },
  ): Promise<BrowserConsumedPermission>;
}
