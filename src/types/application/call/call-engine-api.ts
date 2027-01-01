import type { CallRoster } from "./call-roster";
import type { CallSignalInput } from "./call-signal-input";
import type { CallSignalView } from "./call-signal-view";

/** Porta do motor P2P para o plano de controle (sinais e roster); mídia nunca passa por aqui. */
export interface CallEngineApi {
  sendSignal: (callId: string, input: CallSignalInput) => Promise<unknown>;
  signals: (callId: string, after: number) => Promise<CallSignalView[]>;
  roster: (callId: string) => Promise<CallRoster>;
}
