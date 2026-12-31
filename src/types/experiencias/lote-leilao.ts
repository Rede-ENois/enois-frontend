import type { ItemLeilao } from "./item-leilao";

export type LoteLeilao = {
  item: ItemLeilao;
  valor: number;
  lanceInicial: number;
  limiteBot1: number;
  limiteBot2: number;
};
