import type { BrowserWorkerPort } from "@/types/application/cooperative-network/browser-worker-port";

import { CooperativeNetworkError } from "../runtime/cooperative-error";

/**
 * Cria um Web Worker dedicado da própria origem (módulo ES). Um worker novo por tarefa isola
 * memória/estado entre execuções e permite cancelar/timeout com `terminate()`.
 */
export function createBrowserWorker(): BrowserWorkerPort {
  if (typeof Worker === "undefined") {
    throw new CooperativeNetworkError(
      "WORKER_UNSUPPORTED",
      "Este navegador não oferece Web Worker para execução isolada.",
    );
  }
  return new Worker(new URL("./worker.ts", import.meta.url), {
    type: "module",
    name: "enois-browser-node",
  });
}
