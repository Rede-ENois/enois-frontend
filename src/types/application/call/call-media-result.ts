import type { CallMediaOutcome } from "./call-media-outcome";

/**
 * Resultado da tentativa local de obter microfone/câmera. O stream fica vivo para a chamada —
 * diferente do pedido antigo de só permissão, aqui as faixas são a própria mídia enviada.
 */
export type CallMediaResult = {
  outcome: CallMediaOutcome;
  stream: MediaStream | null;
};
