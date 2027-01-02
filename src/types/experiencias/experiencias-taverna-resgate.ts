import type { TavernaState } from "@rede-enois/design-system/domain";

/** Resposta do resgate de objetivo diário da Taverna Idle. */
export type ExperienciasTavernaResgate = {
  amountMf: number;
  alreadyGranted: boolean;
  taverna: TavernaState;
};
