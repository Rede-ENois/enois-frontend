import type { CallSignalKind } from "./call-signal-kind";

/** Sinal recebido pelo destinatário; `id` é numérico em string e serve de cursor para o `after`. */
export type CallSignalView = {
  id: string;
  fromUserId: string;
  kind: CallSignalKind;
  payload: string;
  createdAt: string;
};
