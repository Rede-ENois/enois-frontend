import type { Produto } from "../../experiencias/produto";

export type JogoTorrar = {
  rodada: number;
  orcamento: number;
  felicidade: number;
  gasto: number;
  ofertas: Produto[][];
  historico: { texto: string; valor: number; emoji: string }[];
  contasPagas: boolean;
};
