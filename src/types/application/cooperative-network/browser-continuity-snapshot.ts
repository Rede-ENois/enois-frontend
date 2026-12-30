/** Contadores observáveis do cache público entre pares (continuidade); sem payload nem chave. */
export type BrowserContinuitySnapshot = {
  active: boolean;
  requestsSent: number;
  requestsReceived: number;
  responsesReceived: number;
  servedToPeers: number;
  servedFromPeers: number;
  misses: number;
  rejected: number;
  lastErrorCode: string | null;
};
