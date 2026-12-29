/** Códigos fechados de erro que o worker pode devolver ao runtime. */
export type BrowserWorkerErrorCode =
  "TASK_KIND_UNSUPPORTED" | "TASK_PAYLOAD_INVALID" | "CPU_LIMIT" | "WORKER_FAILED";
