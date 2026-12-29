import type { BrowserTaskKind } from "./browser-task-kind";
import type { BrowserTaskPayload } from "./browser-task-payload";

/**
 * Pedido de execução local de uma tarefa.
 *
 * <p>`idempotencyKey` é obrigatória: repetir o mesmo pedido com a mesma chave e o mesmo payload
 * devolve o job existente sem executar de novo; a mesma chave com outro payload é conflito.
 * `timeoutMs` e `cpuMs` são opcionais e nunca podem passar do teto local.</p>
 */
export type BrowserTaskEnvelope = {
  idempotencyKey: string;
  task: {
    kind: BrowserTaskKind;
    payload: BrowserTaskPayload;
  };
  timeoutMs?: number;
  cpuMs?: number;
};
