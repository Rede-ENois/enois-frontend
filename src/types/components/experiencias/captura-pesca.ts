import type { Peixe } from "../../experiencias/peixe";

export type CapturaPesca = {
  peixe: Peixe | null;
  pontos: number;
  tensaoMaxima: number;
  sucesso: boolean;
};
