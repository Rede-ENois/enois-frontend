/** Faixa remota recebida de um vizinho; `sourcePeerId` é por onde ela entrou e o dono é quem a produziu. */
export type CallRemoteMedia = {
  track: MediaStreamTrack;
  ownerUserId: string;
  sourcePeerId: string;
  kind: "audio" | "video";
  endedListener: () => void;
};
