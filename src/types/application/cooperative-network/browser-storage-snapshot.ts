import type { BrowserStorageBackend } from "./browser-storage-backend";

/**
 * Estado observável do armazenamento cooperativo do Browser Node (etapa H).
 *
 * `fragmentsStored`/`bytesUsed` contam tudo o que está no disco local (próprio e de pares);
 * `uploads` são PUTs confirmados em pares, `downloads` são fragmentos recuperados de pares,
 * `releases` são liberações locais/remotas confirmadas, `expired` são removidos por expiração,
 * `corrupted` são falhas de integridade detectadas e `reconciled` são divergências corrigidas.
 */
export type BrowserStorageSnapshot = {
  backend: BrowserStorageBackend;
  available: boolean;
  fragmentsStored: number;
  bytesUsed: number;
  bytesLimit: number;
  uploads: number;
  downloads: number;
  releases: number;
  expired: number;
  corrupted: number;
  reconciled: number;
  lastErrorCode: string | null;
};
