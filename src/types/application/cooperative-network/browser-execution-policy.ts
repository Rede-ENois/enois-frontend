/** Teto local de execução no navegador; pedido nenhum passa destes números. */
export type BrowserExecutionPolicy = {
  maxQueueItems: number;
  maxQueueBytes: number;
  maxInputBytes: number;
  maxOutputBytes: number;
  defaultTimeoutMs: number;
  maxTimeoutMs: number;
  defaultCpuMs: number;
  maxCpuMs: number;
  maxAttempts: number;
  maxTerminalJobs: number;
};
