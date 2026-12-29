import type { BrowserWorkerPort } from "./browser-worker-port";

/** Cria um worker novo por tarefa; a injeção permite testar timeout/cancelamento sem browser. */
export type BrowserWorkerFactory = () => BrowserWorkerPort;
