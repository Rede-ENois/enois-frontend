/** Manifesto assinado de um fragmento cooperativo cifrado (etapa H). */
export type BrowserStorageManifest = {
  fragmentId: string;
  ownerNodeId: string;
  digestBase64Url: string;
  byteLength: number;
  ivBase64Url: string;
  cipher: "AES-GCM";
  createdAt: number;
  expiresAt: number;
};
