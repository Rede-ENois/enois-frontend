import type { FortalezaRelatorio, FortalezaState } from "@rede-enois/design-system/domain";

/** Resposta da simulação de uma onda da Última Fortaleza (relatório + estado atualizado). */
export type ExperienciasFortalezaOndaResultado = {
  relatorio: FortalezaRelatorio;
  fortaleza: FortalezaState;
};
