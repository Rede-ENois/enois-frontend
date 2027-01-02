import type { FortalezaState } from "@rede-enois/design-system/domain";

/** Resposta do resgate de conquista ou prêmio do desafio da Última Fortaleza. */
export type ExperienciasFortalezaResgate = {
  amountMf: number;
  alreadyGranted: boolean;
  fortaleza: FortalezaState;
};
