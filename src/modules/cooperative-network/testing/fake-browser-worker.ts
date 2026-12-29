import type { BrowserWorkerFactory } from "@/types/application/cooperative-network/browser-worker-factory";
import type { BrowserWorkerPort } from "@/types/application/cooperative-network/browser-worker-port";
import type { BrowserWorkerRequest } from "@/types/application/cooperative-network/browser-worker-request";

/**
 * Worker falso para testes: registra mensagens, simula resposta/erro e conta `terminate()`.
 * Não executa nada por conta própria; o teste (ou um adaptador para `executeWorkerRequest`)
 * decide o que responder, permitindo provar timeout, cancelamento e validação de protocolo.
 */
export class FakeBrowserWorker implements BrowserWorkerPort {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  readonly posted: unknown[] = [];
  terminateCount = 0;
  private readonly onPost:
    ((message: BrowserWorkerRequest, worker: FakeBrowserWorker) => void) | null;

  constructor(
    onPost: ((message: BrowserWorkerRequest, worker: FakeBrowserWorker) => void) | null = null,
  ) {
    this.onPost = onPost;
  }

  postMessage(message: unknown): void {
    this.posted.push(message);
    this.onPost?.(message as BrowserWorkerRequest, this);
  }

  terminate(): void {
    this.terminateCount += 1;
  }

  respond(data: unknown): void {
    this.onmessage?.({ data } as unknown as MessageEvent);
  }

  fail(message = "falha simulada no worker"): void {
    this.onerror?.({ message } as unknown as ErrorEvent);
  }

  messageError(): void {
    this.onmessageerror?.({} as unknown as MessageEvent);
  }
}

export function createFakeWorkerFactory(
  onPost: ((message: BrowserWorkerRequest, worker: FakeBrowserWorker) => void) | null = null,
): { factory: BrowserWorkerFactory; workers: FakeBrowserWorker[] } {
  const workers: FakeBrowserWorker[] = [];
  const factory: BrowserWorkerFactory = () => {
    const worker = new FakeBrowserWorker(onPost);
    workers.push(worker);
    return worker;
  };
  return { factory, workers };
}
