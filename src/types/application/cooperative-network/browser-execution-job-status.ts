/** Estados persistidos de um job da fila local de execução do Browser Node. */
export type BrowserExecutionJobStatus =
  "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "TIMED_OUT";
