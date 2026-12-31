/** Contadores observáveis das tarefas cooperativas remotas (etapa G); sem payload nem chave. */
export type BrowserRemoteSnapshot = {
  sent: number;
  succeeded: number;
  failed: number;
  received: number;
  completed: number;
  duplicates: number;
  lastErrorCode: string | null;
};
