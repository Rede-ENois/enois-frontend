/** Faixa que deve sair por uma conexão: local ou encaminhada de outro participante do anel. */
export type CallDesiredTrack = {
  track: MediaStreamTrack;
  ownerUserId: string;
  kind: "audio" | "video";
};
