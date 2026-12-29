import type { BrowserPublicJwk } from "./browser-public-jwk";

/** Par ECDSA P-256 recém-gerado: privada não exportável + JWK público + thumbprint RFC 7638. */
export type GeneratedDeviceKey = {
  privateKey: CryptoKey;
  publicKey: CryptoKey;
  publicJwk: BrowserPublicJwk;
  thumbprint: string;
};
