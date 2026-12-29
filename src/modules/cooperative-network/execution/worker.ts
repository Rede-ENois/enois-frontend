import { executeWorkerRequest } from "./worker-core";

/**
 * Entrada do Web Worker dedicado do Browser Node (Etapa C).
 *
 * O bundle é servido pela própria origem (`worker-src 'self'`), roda uma tarefa por worker e só
 * fala o protocolo tipado de `worker-core`. Cancelar/timeout é responsabilidade do runtime, que
 * encerra o worker com `terminate()`.
 */
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent) => void) | null;
  postMessage: (message: unknown) => void;
};

scope.onmessage = (event: MessageEvent) => {
  void executeWorkerRequest(event.data).then((response) => {
    if (response) scope.postMessage(response);
  });
};
