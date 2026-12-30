import type { BrowserRemoteTaskStatus } from "./browser-remote-task-status";
import type { BrowserTaskResult } from "./browser-task-result";

/** Resultado de uma tarefa cooperativa remota, já validado contra o pedido e a assinatura do par. */
export type BrowserRemoteTaskResult = {
  taskId: string;
  peerNodeId: string;
  attempt: number;
  status: BrowserRemoteTaskStatus;
  result: BrowserTaskResult | null;
  errorCode: string | null;
};
