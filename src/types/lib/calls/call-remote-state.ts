/** Último estado de mídia anunciado por um participante (mudo/câmera), com o número de sequência. */
export type CallRemoteState = {
  audioMuted: boolean;
  videoOff: boolean;
  seq: number;
};
