import type { BrowserTaskKind } from "./browser-task-kind";
import type { BrowserTaskPayload } from "./browser-task-payload";

/**
 * Pedido de tarefa cooperativa para um par P2P (etapa G).
 *
 * <p>`idempotencyKey` e `taskId` (opcional; gerado quando ausente) tornam a repetição segura: o
 * par devolve o mesmo resultado sem executar de novo. O pedido nunca leva JavaScript, só o tipo
 * fechado e o payload do contrato local.</p>
 */
export type BrowserRemoteTaskInput = {
  taskId?: string;
  idempotencyKey: string;
  task: {
    kind: BrowserTaskKind;
    payload: BrowserTaskPayload;
  };
  timeoutMs?: number;
  cpuMs?: number;
};
