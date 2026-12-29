/** Limites e consentimentos declarados pelo dono para um dispositivo BROWSER. */
export type BrowserNodeLimits = {
  storageMb: number;
  bandwidthMbps: number;
  processingEnabled: boolean;
  storageEnabled: boolean;
};
