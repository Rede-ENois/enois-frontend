/** Estado de mídia de um participante, trocado pelo DataChannel e encaminhado no anel. */
export type CallStatePayload = {
  type: "state";
  userId: string;
  audioMuted: boolean;
  videoOff: boolean;
  seq: number;
};
