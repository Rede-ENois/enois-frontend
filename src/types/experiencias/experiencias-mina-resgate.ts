import type { MinaState } from "@rede-enois/design-system/domain";

/** Resposta do resgate de marco de profundidade da Mina Infinita. */
export type ExperienciasMinaResgate = {
  amountMf: number;
  alreadyGranted: boolean;
  mina: MinaState;
};
