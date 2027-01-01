/** Evento `call-signal` do stream: existe um sinal novo na caixa de entrada daquela chamada. */
export type CallSignalEvent = {
  callId: string;
  signalId: string;
  fromUserId: string;
  kind: string;
};
