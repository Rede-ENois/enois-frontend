/** Um dia pago/pendente (ou a conferência do mês) no histórico do painel. */
export type RbuCiclo = {
  dia: string;
  estado: string;
  elegiveis: number;
  pagos: number;
  naoPagos: number;
  valorPorPessoaMf: number;
  pagoMf: number;
  faltandoMf: number;
  /** A revisão do valor que pagou o dia (`auto`, `auto@3`, manual). */
  politica?: string | null;
  em?: string;
  fechadoEm?: string | null;
  mensagem?: string | null;
};
