import type { FigurinhaComunidade } from "@/types/application/figurinhas/figurinha-comunidade";

export type EnvioDeFigurinhaProps = {
  logado: boolean;
  /** Publicou: o seletor mostra a nova na hora, sem esperar o cache expirar. */
  aoPublicar?: (figurinha: FigurinhaComunidade) => void;
  /** Publicou: o formulário já cumpriu o que vinha fazer e fecha por cima da lista. */
  aoFechar?: () => void;
};
