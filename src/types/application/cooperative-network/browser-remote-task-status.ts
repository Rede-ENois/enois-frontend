/** Estado terminal de uma tarefa cooperativa executada por outro navegador (etapa G). */
export type BrowserRemoteTaskStatus = "SUCCEEDED" | "FAILED" | "CANCELLED" | "TIMED_OUT";
