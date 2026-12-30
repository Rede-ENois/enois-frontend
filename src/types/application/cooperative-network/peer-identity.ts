import type { BrowserPublicJwk } from "./browser-public-jwk";

/**
 * Material local necessário para o handshake P2P assinar com a chave do dispositivo. É um recorte
 * da identidade persistida; a chave privada continua não exportável e nunca sai do runtime.
 */
export type PeerIdentity = {
  nodeId: string;
  privateKey: CryptoKey;
  publicJwk: BrowserPublicJwk;
  thumbprint: string;
};
