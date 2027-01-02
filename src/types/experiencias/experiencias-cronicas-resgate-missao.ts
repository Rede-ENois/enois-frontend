import type { CronicasState } from "@rede-enois/design-system/domain";

/** Resposta do resgate de missão das Crônicas de Énóis. */
export type ExperienciasCronicasResgateMissao = {
  alreadyGranted: boolean;
  ouroGanho: number;
  itemId: string | null;
  itemQtd: number;
  cronicas: CronicasState;
};
