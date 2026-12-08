import type { EconomyTitle } from "@rede-enois/design-system/domain";

/** Cartão da aba Economia (renda básica e títulos do RPA), já em texto: a rota só liga as buscas. */
export type EconomiaCardView = {
  key: string;
  /** Títulos prontos para a lista do design system (pago em verde, recusado neutro). */
  titles: EconomyTitle[];
  /** Legenda sob a lista (o que entra nos títulos e o que ficou de fora). */
  values: string;
};
