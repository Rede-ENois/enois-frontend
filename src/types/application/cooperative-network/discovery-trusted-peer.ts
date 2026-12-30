import type { BrowserPublicJwk } from "./browser-public-jwk";

/**
 * Âncora de confiança da descoberta: chave pública do dispositivo, aprendida do diretório do
 * Control Plane ou de uma sessão P2P autenticada — nunca da própria entrada recebida.
 */
export type DiscoveryTrustedPeer = {
  nodeId: string;
  publicKey: BrowserPublicJwk;
  keyThumbprint: string;
};
