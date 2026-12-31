/** Contadores observáveis da descoberta distribuída (etapa I); sem payload nem chave. */
export type BrowserDiscoverySnapshot = {
  active: boolean;
  knownNodes: number;
  trustedNodes: number;
  reconciled: number;
  duplicates: number;
  conflicts: number;
  rollbacks: number;
  rejected: number;
  logsSent: number;
  logsReceived: number;
  lastErrorCode: string | null;
};
