/** API que a fixture do smoke Playwright expõe em `globalThis.__enoisCoopSmoke`. */
export type CooperativeSmokeApi = {
  runOpfs: () => Promise<{ backend: string; bytes: number; digest: string }>;
  runIndexedDb: () => Promise<{
    thumbprint: string;
    privateKeyExtractable: boolean;
    signatureValid: boolean;
    capabilities: { webCrypto: boolean; indexedDb: boolean; opfs: boolean; webRtc: boolean };
  }>;
  runCache: () => Promise<{ cache: string; entries: number; cleared: boolean }>;
  runWebRtc: () => Promise<{
    open: boolean;
    receivedByB: string;
    receivedByA: string;
    path: string;
  }>;
};
