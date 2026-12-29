import type { BrowserWorkerFactory } from "@/types/application/cooperative-network/browser-worker-factory";
import type { BrowserWorkerPort } from "@/types/application/cooperative-network/browser-worker-port";
import type { BrowserWorkerRequest } from "@/types/application/cooperative-network/browser-worker-request";
import type { BrowserWorkerResponse } from "@/types/application/cooperative-network/browser-worker-response";

import { CooperativeNetworkError } from "../runtime/cooperative-error";
import { validateWorkerResponse } from "./task-contract";

/**
 * Ciclo de vida de uma execução: cria um worker novo, envia uma mensagem `execute`, valida a
 * resposta contra o pedido e encerra o worker ao final. Timeout, cancelamento, `onerror` e
 * resposta fora do protocolo sempre terminam o worker e rejeitam com código estável — o worker
 * nunca fica pendurado e a tarefa nunca cai para a thread principal.
 */
export class BrowserWorkerRunner {
  readonly promise: Promise<BrowserWorkerResponse>;
  private readonly request: BrowserWorkerRequest;
  private worker: BrowserWorkerPort | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private settled = false;
  private resolvePromise!: (value: BrowserWorkerResponse) => void;
  private rejectPromise!: (reason: unknown) => void;

  constructor(
    createWorker: BrowserWorkerFactory,
    request: BrowserWorkerRequest,
    timeoutMs: number,
  ) {
    this.request = request;
    this.promise = new Promise((resolve, reject) => {
      this.resolvePromise = resolve;
      this.rejectPromise = reject;
    });
    try {
      const worker = createWorker();
      this.worker = worker;
      worker.onmessage = (event) => this.handleMessage(event.data);
      worker.onerror = () =>
        this.fail(new CooperativeNetworkError("WORKER_ERROR", "O worker falhou."));
      worker.onmessageerror = () =>
        this.fail(new CooperativeNetworkError("WORKER_ERROR", "Mensagem do worker inválida."));
      this.timer = setTimeout(() => {
        this.fail(new CooperativeNetworkError("TASK_TIMEOUT", "Tempo limite da tarefa esgotado."));
      }, timeoutMs);
      worker.postMessage(request);
    } catch (error) {
      const code = error instanceof CooperativeNetworkError ? error.code : "WORKER_ERROR";
      this.fail(
        new CooperativeNetworkError(
          code,
          error instanceof Error ? error.message : "Não foi possível iniciar o worker.",
        ),
      );
    }
  }

  cancel(): void {
    this.fail(new CooperativeNetworkError("TASK_CANCELLED", "Tarefa cancelada."));
  }

  private handleMessage(raw: unknown): void {
    if (this.settled) return;
    try {
      const response = validateWorkerResponse(raw, this.request);
      this.finish();
      if (response.type === "error") {
        this.rejectPromise(
          new CooperativeNetworkError(
            response.code,
            `O worker recusou a tarefa (${response.code}).`,
          ),
        );
        return;
      }
      this.resolvePromise(response);
    } catch (error) {
      this.fail(error);
    }
  }

  private fail(error: unknown): void {
    if (this.settled) return;
    this.finish();
    this.rejectPromise(error);
  }

  private finish(): void {
    this.settled = true;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const worker = this.worker;
    this.worker = null;
    if (!worker) return;
    worker.onmessage = null;
    worker.onerror = null;
    worker.onmessageerror = null;
    try {
      worker.terminate();
    } catch {
      // Worker já encerrado pelo navegador; nada a fazer.
    }
  }
}
