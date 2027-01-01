import type { CallSignalKind } from "./call-signal-kind";

/** Sinal enviado a outra pessoa presente na sala (payload opaco, até 32 KiB). */
export type CallSignalInput = {
  toUserId: string;
  kind: CallSignalKind;
  payload: string;
};
