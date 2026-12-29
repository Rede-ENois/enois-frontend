/**
 * Estado observável do executor local do Browser Node.
 *
 * <p>Não carrega payload nem resultado: só contadores e o último código de erro, para a UI e o
 * runtime saberem se há worker, fila e processamento em andamento.</p>
 */
export type BrowserExecutionSnapshot = {
  state: "unavailable" | "paused" | "idle" | "running" | "error";
  workerSupported: boolean;
  queued: number;
  running: boolean;
  completed: number;
  failed: number;
  lastErrorCode: string | null;
};
