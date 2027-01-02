import type { CronicasState } from "@rede-enois/design-system/domain";

/** Resposta do resgate de conquista ou caçada diária das Crônicas de Énóis. */
export type ExperienciasCronicasResgateEmissao = {
  amountMf: number;
  alreadyGranted: boolean;
  cronicas: CronicasState;
};
