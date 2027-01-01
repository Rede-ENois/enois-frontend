/**
 * Conteúdo JSON que viaja dentro do payload opaco do sinal. `ownersByMid` diz de quem é cada
 * faixa enviada naquela descrição — é o que permite encaminhar mídia no anel sem confundir donos.
 */
export type CallSignalPayload = {
  type: "offer" | "answer";
  sdp: string;
  ownersByMid?: Record<string, string>;
};
